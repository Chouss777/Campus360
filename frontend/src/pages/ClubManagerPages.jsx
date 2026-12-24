import { api, uploadImage } from "../api.js";
import { useResource } from "../hooks.js";
import { Action, Badge, Field, Form, ResourceState } from "../components.jsx";
import { ClubAvatar } from "../ui/ClubAvatar.jsx";
import { Artwork } from "../ui/Artwork.jsx";
import { Icon } from "../ui/Icons.jsx";
import { eventDate } from "../ui/presentation.js";
import { ClubSwitcher, Initials, Meter, StatTile } from "../ui/workspace.jsx";
import { formatDay, useSelectedClub } from "../ui/workspace.js";

function useManagedClubs() {
  return useResource("/managed/clubs");
}

function ClubHero({ club, children }) {
  return (
    <header className="card ws-identity ws-club-hero">
      <span className="club-monogram ws-logo-lg">
        <ClubAvatar club={club} size={34} />
      </span>
      <div>
        <span className="eyebrow">Club dont vous êtes responsable</span>
        <h1>{club.nomClub}</h1>
        <p>{club.categorie}</p>
        <span className="ws-stack">
          <Badge>{club.statutActif ? "Actif" : "Archivé"}</Badge>
        </span>
      </div>
      <div className="ws-hero-actions">{children}</div>
    </header>
  );
}

/** Dashboard of a club responsible: one club at a time, everything needed to run it. */
export function ClubDashboard({ user }) {
  const clubs = useManagedClubs();
  const list = clubs.data || [];
  const [selected, choose] = useSelectedClub(list);
  const club = list.find((item) => item.id === selected);
  const events = useResource("/managed/events");
  const members = useResource(selected ? `/clubs/${selected}/memberships` : null);
  const clubEvents = (events.data || []).filter((event) => event.clubId === selected);
  const upcoming = clubEvents
    .filter((event) => !event.passe && event.statut !== "ANNULE")
    .sort((a, b) => new Date(a.dateHeureDebut) - new Date(b.dateHeureDebut));
  const pending = (members.data || []).filter((member) => member.statut === "EN_ATTENTE");
  const reload = () => {
    clubs.reload();
    members.reload();
  };
  return (
    <ResourceState resource={clubs}>
      {club ? (
        <>
          <p className="ws-greeting">
            Bonjour, <strong>{user.prenom}</strong> — voici l’essentiel de votre club.
          </p>
          <ClubSwitcher clubs={list} value={selected} onChange={choose} />
          <ClubHero club={club}>
            <a className="button primary" href="#/manage/events/new">
              <Icon name="plus" size={16} /> Créer un événement
            </a>
            <a className="button" href="#/manage/club">
              <Icon name="edit" size={16} /> Modifier la fiche
            </a>
            {club.statutActif && (
              <a className="button" href={`#/clubs/${club.id}`}>
                Page publique <Icon name="arrow" size={15} />
              </a>
            )}
          </ClubHero>
          <div className="ws-stats">
            <StatTile icon="users" label="Membres" value={club.nombreMembres} href="#/manage/members" />
            <StatTile
              icon="mail"
              label="Demandes en attente"
              value={club.demandesEnAttente}
              detail={club.demandesEnAttente ? "À traiter" : "Tout est à jour"}
              href="#/manage/members"
            />
            <StatTile icon="calendar" label="Événements à venir" value={club.evenementsAVenir} href="#/manage/events" />
            <StatTile icon="check" label="Inscriptions confirmées" value={club.inscriptionsConfirmees} />
          </div>
          <div className="ws-columns">
            <section className="card ws-panel">
              <header className="section-heading">
                <h2>Demandes d’adhésion</h2>
                <a className="text-link" href="#/manage/members">
                  Tous les membres <Icon name="arrow" size={15} />
                </a>
              </header>
              <ResourceState resource={members}>
                {pending.length ? (
                  <ul className="ws-list">
                    {pending.slice(0, 5).map((member) => (
                      <li key={member.id}>
                        <Initials person={member} />
                        <div>
                          <strong>
                            {member.prenom} {member.nom}
                          </strong>
                          <small>Demande du {formatDay(member.dateDemande)}</small>
                        </div>
                        <span className="ws-row-actions">
                          {["ACCEPTE", "REFUSE"].map((statut) => (
                            <Action
                              key={statut}
                              success={statut === "ACCEPTE" ? "Demande acceptée." : "Demande refusée."}
                              className={`compact ${statut === "ACCEPTE" ? "primary" : ""}`}
                              onClick={async () => {
                                await api(`/clubs/${club.id}/memberships/${member.id}`, {
                                  method: "PATCH",
                                  body: { statut },
                                });
                                reload();
                              }}
                            >
                              {statut === "ACCEPTE" ? "Accepter" : "Refuser"}
                            </Action>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ws-muted">Aucune demande en attente.</p>
                )}
              </ResourceState>
            </section>
            <section className="card ws-panel">
              <header className="section-heading">
                <h2>Prochains événements</h2>
                <a className="text-link" href="#/manage/events">
                  Tous les événements <Icon name="arrow" size={15} />
                </a>
              </header>
              <ResourceState resource={events}>
                {upcoming.length ? (
                  <ul className="ws-list">
                    {upcoming.slice(0, 5).map((event) => (
                      <li key={event.id}>
                        <span className="event-thumbnail ws-mini-art">
                          <Artwork category={event.categorie} title={event.titre} organizer={event.organisateur} />
                        </span>
                        <div>
                          <a href={`#/manage/events/${event.id}`}>{event.titre}</a>
                          <small>
                            {eventDate(event)} · {eventDate(event, "time")} · {event.lieu}
                          </small>
                          <Meter
                            value={event.capaciteMax - event.placesRestantes}
                            max={event.capaciteMax}
                            label="Inscriptions confirmées"
                          />
                        </div>
                        <span className="ws-stack">
                          <Badge>{event.statut}</Badge>
                          <a
                            className="button compact"
                            href={`#/manage/events/${event.id}`}
                            aria-label={`Gérer ${event.titre}`}
                          >
                            <Icon name="edit" size={15} />
                          </a>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="ws-muted">
                    <p>Aucun événement à venir.</p>
                    <a className="text-link" href="#/manage/events/new">
                      Préparer le prochain <Icon name="arrow" size={15} />
                    </a>
                  </div>
                )}
              </ResourceState>
            </section>
          </div>
          <p className="ws-note">
            <Icon name="shield" size={16} /> Le renommage, l’archivage et la suppression du club
            relèvent de l’administration universitaire.
          </p>
        </>
      ) : (
        <p className="empty">Vous n’êtes responsable d’aucun club actif.</p>
      )}
    </ResourceState>
  );
}

/** The club sheet a responsible may edit. Name, visibility and deletion stay with the administration. */
export function ClubEditor() {
  const clubs = useManagedClubs();
  const list = clubs.data || [];
  const [selected, choose] = useSelectedClub(list);
  const club = list.find((item) => item.id === selected);
  return (
    <ResourceState resource={clubs}>
      {club ? (
        <>
          <ClubSwitcher clubs={list} value={selected} onChange={choose} />
          <ClubHero club={club}>
            <a className="button" href="#/manage">
              <Icon name="back" size={15} /> Tableau de bord
            </a>
          </ClubHero>
          <section className="card ws-panel ws-narrow">
            <h2>Fiche du club</h2>
            <p className="ws-muted">
              Ces informations apparaissent sur la page publique du club.
            </p>
            <Form
              key={club.id}
              submitLabel="Enregistrer la fiche"
              onSubmit={async (values) => {
                const body = Object.fromEntries(values);
                body.logoUrl = await uploadImage(values.get("logoFile"), body.logoUrl, "logo");
                delete body.logoFile;
                delete body.nomAffiche;
                await api(`/managed/clubs/${club.id}`, { method: "PUT", body });
                clubs.reload();
                return "Fiche du club enregistrée.";
              }}
            >
              <Field label="Nom du club" name="nomAffiche" defaultValue={club.nomClub} disabled />
              <p className="field-hint">
                Pour renommer ou archiver le club, contactez l’administration.
              </p>
              <Field name="categorie" label="Catégorie" required maxLength={120} defaultValue={club.categorie} />
              <label>
                Description
                <textarea name="description" rows={6} required maxLength={20000} defaultValue={club.description} />
              </label>
              <div className="form-grid">
                <Field name="logoUrl" label="URL du logo" defaultValue={club.logoUrl || ""} />
                <Field name="logoFile" label="Nouveau logo · PNG ou JPEG, 2 Mo" type="file" accept="image/png,image/jpeg" />
              </div>
              <Field name="contact" label="Contact du club" maxLength={500} defaultValue={club.contact || ""} />
              <label>
                Bureau du club
                <textarea name="bureau" maxLength={1000} defaultValue={club.bureau || ""} />
              </label>
            </Form>
          </section>
        </>
      ) : (
        <p className="empty">Vous n’êtes responsable d’aucun club.</p>
      )}
    </ResourceState>
  );
}
