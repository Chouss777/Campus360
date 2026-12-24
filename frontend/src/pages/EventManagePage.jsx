import { api, dateTime, navigate } from "../api.js";
import { useResource } from "../hooks.js";
import { Action, Badge, ResourceState } from "../components.jsx";
import { EventWizard } from "./EventWizard.jsx";
import { Artwork } from "../ui/Artwork.jsx";
import { Icon } from "../ui/Icons.jsx";
import { BackLink, Initials, Meter, StatTile } from "../ui/workspace.jsx";
import { formatDay } from "../ui/workspace.js";
import { toast } from "../ui/toast.js";

const STATUS_HELP = {
  BROUILLON: "Brouillon : invisible pour les étudiants. Publiez-le quand il est prêt.",
  PUBLIE: "Publié : visible dans le catalogue, les étudiants peuvent s’inscrire.",
  SUSPENDU: "Suspendu par l’administration : masqué du catalogue, les inscriptions sont conservées.",
  ANNULE: "Annulé : retiré du catalogue. Il ne peut plus être republié.",
};

/** Same fields as the event form, so a status change keeps everything else unchanged. */
function eventBody(event, statut) {
  return {
    titre: event.titre,
    description: event.description,
    categorie: event.categorie,
    dateHeureDebut: event.dateHeureDebut,
    dateHeureFin: event.dateHeureFin,
    lieu: event.lieu,
    capaciteMax: event.capaciteMax,
    clubId: event.clubId || null,
    statut,
  };
}

/** One event, with everything its organizer (or the administration) needs: figures, actions and registrants. */
export function ManagedEventPage({ id, admin = false }) {
  const resource = useResource(`/managed/events/${id}`);
  const event = resource.data;
  const base = admin ? "/admin/events" : "/manage/events";
  async function setStatus(statut, message) {
    await api(`/events/${id}`, { method: "PUT", body: eventBody(event, statut) });
    toast(message);
    resource.reload();
  }
  async function moderate(action, message) {
    await api(`/admin/events/${id}/${action}`, { method: "POST" });
    toast(message);
    resource.reload();
  }
  return (
    <>
      <BackLink href={`#${base}`}>{admin ? "Modération des événements" : "Mes événements"}</BackLink>
      <ResourceState resource={resource} errorLabel="Événement introuvable ou non autorisé.">
        {event && (
          <>
            <header className="card ws-identity ws-event-hero">
              <span className="event-thumbnail ws-event-art">
                <Artwork category={event.categorie} title={event.titre} organizer={event.organisateur} />
              </span>
              <div>
                <span className="eyebrow">{event.clubId ? "Événement de club" : "Événement d’annonceur"} · {event.organisateur}</span>
                <h1>{event.titre}</h1>
                <span className="ws-stack">
                  <Badge>{event.statut}</Badge>
                  {event.passe && <Badge>Terminé</Badge>}
                  <small>{event.categorie}</small>
                </span>
              </div>
              <div className="ws-hero-actions">
                {!admin && event.statut !== "ANNULE" && (
                  <a className="button" href={`#${base}/${id}/edit`}>
                    <Icon name="edit" size={16} /> Modifier
                  </a>
                )}
                {!admin && event.statut === "BROUILLON" && (
                  <Action className="primary" onClick={() => setStatus("PUBLIE", "Événement publié. Les étudiants intéressés vont être prévenus.")}>
                    Publier maintenant
                  </Action>
                )}
                {!admin && (event.statut === "BROUILLON" || event.statut === "PUBLIE") && (
                  <Action
                    confirm="Annuler cet événement ? Il sera retiré du catalogue et ne pourra plus être republié."
                    onClick={() => setStatus("ANNULE", "Événement annulé.")}
                  >
                    Annuler l’événement
                  </Action>
                )}
                {admin && event.statut === "BROUILLON" && (
                  <Action className="primary" onClick={() => moderate("validate", "Événement validé et publié.")}>
                    Valider et publier
                  </Action>
                )}
                {admin && event.statut === "PUBLIE" && (
                  <Action onClick={() => moderate("suspend", "Événement suspendu.")}>Suspendre</Action>
                )}
                {admin && event.statut === "SUSPENDU" && (
                  <Action className="primary" onClick={() => moderate("restore", "Événement rétabli.")}>
                    Rétablir
                  </Action>
                )}
                {admin && event.statut !== "ANNULE" && (
                  <Action
                    confirm="Retirer définitivement cet événement du catalogue ?"
                    onClick={() => moderate("withdraw", "Événement retiré du catalogue.")}
                  >
                    Retirer
                  </Action>
                )}
                {event.statut === "PUBLIE" && (
                  <a className="button" href={`#/events/${id}`}>
                    Page publique <Icon name="arrow" size={15} />
                  </a>
                )}
              </div>
            </header>
            <p className="ws-note">
              <Icon name="alert" size={16} /> {STATUS_HELP[event.statut]}
            </p>
            <div className="ws-stats ws-event-stats">
              <StatTile icon="check" label="Inscriptions confirmées" value={event.capaciteMax - event.placesRestantes} />
              <StatTile icon="users" label="Places restantes" value={event.placesRestantes} detail={`sur ${event.capaciteMax}`} />
              <StatTile icon="calendar" label="Début" value={formatDay(event.dateHeureDebut)} detail={dateTime(event.dateHeureDebut, event.dateHeureDebutCampus)} />
              <StatTile icon="pin" label="Lieu" value={event.lieu} />
            </div>
            <div className="ws-columns">
              <section className="card ws-panel">
                <h2>Informations</h2>
                <Meter value={event.capaciteMax - event.placesRestantes} max={event.capaciteMax} label="Remplissage" />
                <dl className="information-grid">
                  <div>
                    <dt>Début</dt>
                    <dd>{dateTime(event.dateHeureDebut, event.dateHeureDebutCampus)}</dd>
                  </div>
                  <div>
                    <dt>Fin</dt>
                    <dd>{dateTime(event.dateHeureFin, event.dateHeureFinCampus)}</dd>
                  </div>
                  <div>
                    <dt>Organisateur</dt>
                    <dd>{event.organisateur}</dd>
                  </div>
                  <div>
                    <dt>Catégorie</dt>
                    <dd>{event.categorie}</dd>
                  </div>
                </dl>
                <h3>Description</h3>
                <p className="preserve-lines">{event.description}</p>
              </section>
              <section className="card ws-panel">
                <h2>Inscrits ({event.inscrits.filter((r) => r.statut === "CONFIRMEE").length})</h2>
                {event.inscrits.length ? (
                  <ul className="ws-list">
                    {event.inscrits.map((registration) => (
                      <li key={registration.id}>
                        <Initials person={registration} />
                        <div>
                          <strong>
                            {registration.prenom} {registration.nom}
                          </strong>
                          <small>
                            {registration.email}
                            {registration.filiere ? ` · ${registration.filiere}` : ""}
                            {registration.niveau ? ` · ${registration.niveau}` : ""}
                          </small>
                          <small>Inscrit le {formatDay(registration.dateInscription)}</small>
                        </div>
                        <Badge>{registration.statut}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ws-muted">
                    Aucune inscription pour le moment.
                    {event.statut === "BROUILLON" && " Publiez l’événement pour ouvrir les inscriptions."}
                  </p>
                )}
              </section>
            </div>
          </>
        )}
      </ResourceState>
    </>
  );
}

/** Full-page editing of one event (same form as creation). */
export function EventEditPage({ id, user }) {
  const resource = useResource(`/managed/events/${id}`);
  return (
    <>
      <BackLink href={`#/manage/events/${id}`}>Retour à l’événement</BackLink>
      <ResourceState resource={resource} errorLabel="Événement introuvable ou non autorisé.">
        {resource.data && (
          <EventWizard
            event={resource.data}
            user={user}
            onCancel={() => navigate(`/manage/events/${id}`)}
            onSaved={() => {
              toast("Modifications enregistrées.");
              navigate(`/manage/events/${id}`);
            }}
          />
        )}
      </ResourceState>
    </>
  );
}
