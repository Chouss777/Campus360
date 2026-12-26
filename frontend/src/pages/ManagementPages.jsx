import { useEffect, useState } from "react";
import { api, dateTime, navigate } from "../api.js";
import { useResource } from "../hooks.js";
import { Action, Badge, ResourceState } from "../components.jsx";
import { Artwork } from "../ui/Artwork.jsx";
import { Icon } from "../ui/Icons.jsx";
import { ClubSwitcher } from "../ui/workspace.jsx";
import { useSelectedClub } from "../ui/workspace.js";

const STATUS_LABELS = {
  BROUILLON: "Brouillons",
  PUBLIE: "Publiés",
  SUSPENDU: "Suspendus",
  ANNULE: "Annulés",
};

export function ManagedEvents({ admin = false }) {
  const resource = useResource(admin ? "/admin/events" : "/managed/events");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const base = admin ? "/admin/events" : "/manage/events";
  // Old links (#/manage/events?edit=id) open the edit page.
  const legacyEdit = new URLSearchParams(window.location.hash.split("?")[1] || "").get("edit");
  useEffect(() => {
    if (legacyEdit && !admin) navigate(`/manage/events/${legacyEdit}/edit`);
  }, [legacyEdit, admin]);
  const moderationActions = {
    BROUILLON: [["validate", "Valider", "Événement validé et publié."]],
    PUBLIE: [["suspend", "Suspendre", "Événement suspendu."]],
    SUSPENDU: [["restore", "Rétablir", "Événement rétabli."]],
  };
  const all = resource.data || [];
  const count = (value) => all.filter((e) => e.statut === value).length;
  const text = query.trim().toLowerCase();
  const events = all.filter(
    (e) =>
      (!status || e.statut === status) &&
      (!text || `${e.titre} ${e.organisateur} ${e.categorie}`.toLowerCase().includes(text)),
  );
  return (
    <>
      <header className="page-heading row">
        <div>
          <h1>{admin ? "Modération des événements" : "Mes événements"}</h1>
          <p>
            {admin
              ? "Tous les événements de la plateforme. Ouvrez un événement pour voir ses détails, ses inscrits et le modérer."
              : "Les événements de votre organisation. Ouvrez un événement pour voir ses inscrits, le publier ou le modifier."}
          </p>
        </div>
        {!admin && (
          <a className="button primary" href="#/manage/events/new">
            <Icon name="plus" size={17} /> Créer un événement
          </a>
        )}
      </header>
      <div className="management-toolbar">
        <label>
          Rechercher
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Titre, organisateur, catégorie…" />
        </label>
        <label>
          Statut
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous les événements ({all.length})</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label} ({count(value)})
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={resource.reload}>
          Actualiser
        </button>
      </div>
      <ResourceState resource={resource}>
        {events.length > 0 ? (
          <div className="table-wrap organizer-table">
            <table>
              <thead>
                <tr>
                  <th>Événement</th>
                  <th>Date et lieu</th>
                  <th>Inscriptions</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>
                      <a className="event-table-title ws-block-link" href={`#${base}/${event.id}`}>
                        <div className="event-thumbnail">
                          <Artwork category={event.categorie} title={event.titre} organizer={event.organisateur} />
                        </div>
                        <div>
                          <strong>{event.titre}</strong>
                          <small>{event.organisateur}</small>
                        </div>
                      </a>
                    </td>
                    <td data-label="Date et lieu">
                      {dateTime(event.dateHeureDebut, event.dateHeureDebutCampus)}
                      <small>{event.lieu}</small>
                    </td>
                    <td data-label="Inscriptions">
                      {event.capaciteMax - event.placesRestantes} / {event.capaciteMax}
                      <small>{event.placesRestantes} places restantes</small>
                    </td>
                    <td data-label="Statut">
                      <Badge>{event.statut}</Badge>
                      {event.passe && <small>Terminé</small>}
                    </td>
                    <td className="management-actions">
                      <a className="button compact primary" href={`#${base}/${event.id}`}>
                        Ouvrir
                      </a>
                      {!admin && event.statut !== "ANNULE" && (
                        <a className="button compact" href={`#/manage/events/${event.id}/edit`}>
                          <Icon name="edit" size={15} /> Modifier
                        </a>
                      )}
                      {admin &&
                        (moderationActions[event.statut] || []).map(([action, label, success]) => (
                          <Action
                            key={action}
                            className="compact"
                            success={success}
                            onClick={async () => {
                              await api(`/admin/events/${event.id}/${action}`, { method: "POST" });
                              resource.reload();
                            }}
                          >
                            {label}
                          </Action>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <Icon name="calendar" size={30} />
            <p>{all.length ? "Aucun événement ne correspond à ces filtres." : "Aucun événement pour le moment."}</p>
            {!admin && !all.length && (
              <a className="button primary" href="#/manage/events/new">
                Créer un événement
              </a>
            )}
          </div>
        )}
      </ResourceState>
    </>
  );
}

export function Members({ user }) {
  const clubs = user.clubs.filter(
    (club) => club.roleDansClub === "RESPONSABLE",
  );
  const [selected, setSelected] = useSelectedClub(clubs);
  const resource = useResource(
    selected ? `/clubs/${selected}/memberships` : null,
  );
  const labels = {
    EN_ATTENTE: "En attente",
    ACCEPTE: "Membre",
    REFUSE: "Refusée",
  };
  const club = clubs.find((item) => item.id === selected);
  return (
    <>
      <header className="page-heading">
        <h1>Membres et demandes</h1>
        <p>
          Répondez aux demandes et gérez les membres{club ? ` de ${club.nomClub}` : ""}.
        </p>
      </header>
      <ClubSwitcher clubs={clubs} value={selected} onChange={setSelected} />
      <ResourceState resource={resource}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Étudiant</th>
                <th>État</th>
                <th>Rôle dans le club</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {resource.data?.map((member) => (
                <tr key={member.id}>
                  <td>
                    <div className="member-name">
                      <span className="avatar">
                        {member.prenom[0]}
                        {member.nom[0]}
                      </span>
                      <div>
                        {member.prenom} {member.nom}
                        <small>{member.email}</small>
                      </div>
                    </div>
                  </td>
                  <td data-label="État">
                    <Badge>{labels[member.statut]}</Badge>
                  </td>
                  <td data-label="Rôle dans le club">
                    {member.roleDansClub === "RESPONSABLE"
                      ? "Responsable"
                      : "Membre"}
                  </td>
                  <td className="actions">
                    {member.statut === "EN_ATTENTE" &&
                      ["ACCEPTE", "REFUSE"].map((statut) => (
                        <Action
                          key={statut}
                          success={statut === "ACCEPTE" ? "Demande acceptée." : "Demande refusée."}
                          onClick={async () => {
                            await api(
                              `/clubs/${selected}/memberships/${member.id}`,
                              { method: "PATCH", body: { statut } },
                            );
                            resource.reload();
                          }}
                        >
                          {statut === "ACCEPTE" ? "Accepter" : "Refuser"}
                        </Action>
                      ))}
                    {member.statut === "ACCEPTE" && (
                      <Action
                        success="Membre retiré du club."
                        confirm={`Retirer ${member.prenom} ${member.nom} du club ?`}
                        onClick={async () => {
                          await api(
                            `/clubs/${selected}/memberships/${member.id}`,
                            { method: "DELETE" },
                          );
                          resource.reload();
                        }}
                      >
                        Retirer
                      </Action>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {resource.data?.length === 0 && (
          <p className="empty">Aucune demande ni adhésion.</p>
        )}
      </ResourceState>
    </>
  );
}

