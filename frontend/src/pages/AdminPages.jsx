import { useState } from "react";
import { api, dateTime, navigate, uploadImage } from "../api.js";
import { useResource } from "../hooks.js";
import { Action, Badge, Field, Form, ResourceState } from "../components.jsx";
import { ClubAvatar } from "../ui/ClubAvatar.jsx";
import { Icon } from "../ui/Icons.jsx";
import { BackLink, BarList, Initials, Meter, RoleBadge, StatTile } from "../ui/workspace.jsx";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, formatDay } from "../ui/workspace.js";

const ROLES = ["ETUDIANT", "ANNONCEUR", "ADMINISTRATEUR"];
const MONTHS = new Intl.DateTimeFormat("fr-MA", { month: "short" });

/* ───────────────────────── Tableau de bord et statistiques ───────────────────────── */

export function AdminDashboard({ user }) {
  const resource = useResource("/admin/stats");
  const [metric, setMetric] = useState("inscriptions");
  const stats = resource.data;
  const metrics = {
    inscriptions: "Inscriptions",
    comptes: "Nouveaux comptes",
    evenements: "Événements programmés",
  };
  return (
    <>
      <header className="page-heading row dashboard-heading">
        <div>
          <h1>Administration</h1>
          <p>
            Bonjour {user.prenom}. Voici les comptes, les clubs et les
            événements de Campus360.
          </p>
        </div>
        <button type="button" onClick={resource.reload}>
          Actualiser
        </button>
      </header>
      <ResourceState resource={resource} loadingLabel="Calcul des statistiques…">
        {stats && (
          <>
            <div className="ws-stats">
              <StatTile
                label="Utilisateurs"
                value={stats.utilisateurs.total}
                detail={`+${stats.utilisateurs.nouveaux} sur 30 jours`}
                href="#/admin/users"
              />
              <StatTile
                label="Clubs actifs"
                value={stats.clubs.actifs}
                detail={`${stats.clubs.total} au total, ${stats.clubs.adhesions} adhésions`}
                href="#/admin/clubs"
              />
              <StatTile
                label="Événements publiés"
                value={stats.evenements.publies}
                detail={`${stats.evenements.aVenir} à venir`}
                href="#/admin/events"
              />
              <StatTile
                label="Inscriptions confirmées"
                value={stats.inscriptions.confirmees}
                detail={`${stats.inscriptions.annulees} annulation${stats.inscriptions.annulees > 1 ? "s" : ""}`}
              />
            </div>

            <div className="ws-attention">
              <a href="#/admin/events" className={stats.evenements.brouillons ? "has-items" : ""}>
                <Icon name="edit" size={18} />
                <span>
                  <strong>{stats.evenements.brouillons}</strong> brouillon
                  {stats.evenements.brouillons > 1 ? "s" : ""} en attente
                </span>
              </a>
              <a href="#/admin/events" className={stats.evenements.suspendus ? "has-items" : ""}>
                <Icon name="shield" size={18} />
                <span>
                  <strong>{stats.evenements.suspendus}</strong> événement
                  {stats.evenements.suspendus > 1 ? "s" : ""} suspendu
                  {stats.evenements.suspendus > 1 ? "s" : ""}
                </span>
              </a>
              <a href="#/admin/users?actif=false" className={stats.utilisateurs.suspendus ? "has-items" : ""}>
                <Icon name="lock" size={18} />
                <span>
                  <strong>{stats.utilisateurs.suspendus}</strong> compte
                  {stats.utilisateurs.suspendus > 1 ? "s" : ""} suspendu
                  {stats.utilisateurs.suspendus > 1 ? "s" : ""}
                </span>
              </a>
              <a href="#/admin/users" className={stats.utilisateurs.nonVerifies ? "has-items" : ""}>
                <Icon name="mail" size={18} />
                <span>
                  <strong>{stats.utilisateurs.nonVerifies}</strong> adresse
                  {stats.utilisateurs.nonVerifies > 1 ? "s" : ""} non vérifiée
                  {stats.utilisateurs.nonVerifies > 1 ? "s" : ""}
                </span>
              </a>
            </div>

            <section className="card ws-panel">
              <header className="section-heading">
                <div>
                  <h2>Activité des six derniers mois</h2>
                  <p>Un indicateur à la fois, mois par mois (heure du campus).</p>
                </div>
                <div className="category-tabs" aria-label="Indicateur affiché">
                  {Object.entries(metrics).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={metric === key ? "selected" : ""}
                      aria-pressed={metric === key}
                      onClick={() => setMetric(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </header>
              <MonthlyChart rows={stats.parMois} metric={metric} label={metrics[metric]} />
            </section>

            <div className="ws-columns">
              <section className="card ws-panel">
                <h2>Comptes par rôle</h2>
                <BarList
                  label="Comptes par rôle"
                  rows={[
                    { label: "Étudiants", value: stats.utilisateurs.etudiants },
                    { label: "Annonceurs", value: stats.utilisateurs.annonceurs },
                    { label: "Administrateurs", value: stats.utilisateurs.administrateurs },
                  ]}
                />
                <dl className="ws-facts">
                  <div><dt>Actifs</dt><dd>{stats.utilisateurs.actifs}</dd></div>
                  <div><dt>Suspendus</dt><dd>{stats.utilisateurs.suspendus}</dd></div>
                  <div><dt>Responsables de club</dt><dd>{stats.clubs.responsables}</dd></div>
                </dl>
              </section>
              <section className="card ws-panel">
                <h2>Événements par statut</h2>
                <BarList
                  label="Événements par statut"
                  rows={[
                    { label: "Publiés", value: stats.evenements.publies },
                    { label: "Brouillons", value: stats.evenements.brouillons },
                    { label: "Suspendus", value: stats.evenements.suspendus },
                    { label: "Annulés", value: stats.evenements.annules },
                  ]}
                />
                <dl className="ws-facts">
                  <div><dt>Par des clubs</dt><dd>{stats.evenements.parClubs}</dd></div>
                  <div><dt>Par des annonceurs</dt><dd>{stats.evenements.parAnnonceurs}</dd></div>
                  <div><dt>Terminés</dt><dd>{stats.evenements.passes}</dd></div>
                </dl>
              </section>
            </div>

            <div className="ws-columns">
              <section className="card ws-panel">
                <h2>Taux de remplissage</h2>
                <p className="ws-muted">
                  Places réservées sur l’ensemble des événements publiés.
                </p>
                <FillRate
                  confirmed={stats.inscriptions.confirmeesPubliees}
                  capacity={stats.inscriptions.capacitePubliee}
                />
              </section>
              <section className="card ws-panel">
                <h2>Catégories d’événements</h2>
                <BarList
                  label="Événements par catégorie"
                  rows={stats.categories.map((c) => ({ label: c.categorie, value: c.total }))}
                />
              </section>
            </div>

            <div className="ws-columns">
              <section className="card ws-panel">
                <header className="section-heading">
                  <h2>Événements les plus suivis</h2>
                  <a className="text-link" href="#/admin/events">
                    Modération <Icon name="arrow" size={15} />
                  </a>
                </header>
                {stats.topEvenements.length ? (
                  <ol className="ws-ranking">
                    {stats.topEvenements.map((event) => (
                      <li key={event.id}>
                        <div>
                          <a href={`#/admin/events/${event.id}`}>{event.titre}</a>
                          <small>{event.organisateur}, {formatDay(event.dateHeureDebut)}</small>
                        </div>
                        <Meter
                          value={event.confirmees}
                          max={event.capaciteMax}
                          label={`${event.confirmees} inscrits sur ${event.capaciteMax} places`}
                        />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="ws-muted">Aucun événement publié.</p>
                )}
              </section>
              <section className="card ws-panel">
                <header className="section-heading">
                  <h2>Clubs les plus actifs</h2>
                  <a className="text-link" href="#/admin/clubs">
                    Clubs <Icon name="arrow" size={15} />
                  </a>
                </header>
                <ol className="ws-ranking">
                  {stats.topClubs.map((club) => (
                    <li key={club.id}>
                      <span className="club-monogram ws-mini-logo">
                        <ClubAvatar club={club} size={18} />
                      </span>
                      <div>
                        <a href={`#/admin/clubs/${club.id}`}>{club.nomClub}</a>
                        <small>
                          {club.membres} membre{club.membres > 1 ? "s" : ""},{" "}
                          {club.evenements} événement{club.evenements > 1 ? "s" : ""} publié
                          {club.evenements > 1 ? "s" : ""}
                        </small>
                      </div>
                      {!club.statutActif && <Badge>Archivé</Badge>}
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </>
        )}
      </ResourceState>
    </>
  );
}

function MonthlyChart({ rows, metric, label }) {
  const max = Math.max(1, ...rows.map((row) => row[metric]));
  const [hover, setHover] = useState(null);
  const month = (key) => {
    const [year, number] = key.split("-").map(Number);
    return MONTHS.format(new Date(Date.UTC(year, number - 1, 15)));
  };
  return (
    <div className="ws-chart">
      <div className="ws-chart-plot" onMouseLeave={() => setHover(null)}>
        {rows.map((row) => (
          <div
            key={row.mois}
            className={`ws-chart-column ${hover === row.mois ? "is-hovered" : ""}`}
            onMouseEnter={() => setHover(row.mois)}
            onFocus={() => setHover(row.mois)}
            onBlur={() => setHover(null)}
            tabIndex={0}
            aria-label={`${month(row.mois)} : ${row[metric]} ${label.toLowerCase()}`}
          >
            {hover === row.mois && (
              <span className="ws-tooltip" role="tooltip">
                <strong>{row[metric]}</strong> {label.toLowerCase()}
                <small>{month(row.mois)} {row.mois.slice(0, 4)}</small>
              </span>
            )}
            <span className="ws-chart-value">{row[metric]}</span>
            <span
              className="ws-chart-bar"
              style={{ height: `${(row[metric] / max) * 100}%` }}
            />
            <span className="ws-chart-label">{month(row.mois)}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label} par mois</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.mois}>
              <th scope="row">{row.mois}</th>
              <td>{row[metric]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FillRate({ confirmed, capacity }) {
  const rate = capacity > 0 ? Math.round((confirmed / capacity) * 100) : 0;
  return (
    <div className="ws-fill">
      <strong>{rate} %</strong>
      <span className="ws-meter-track ws-fill-track">
        <span className="ws-meter-fill" style={{ width: `${Math.min(100, rate)}%` }} />
      </span>
      <small>
        {confirmed} places réservées sur {capacity} proposées
      </small>
    </div>
  );
}

/* ───────────────────────── Utilisateurs ───────────────────────── */

function ClubChips({ clubs }) {
  if (!clubs?.length) return <span className="ws-muted">Aucun club</span>;
  const visible = clubs.slice(0, 3);
  return (
    <span className="ws-chips">
      {visible.map((club) => (
        <span
          key={club.id}
          className={`ws-chip ${club.roleDansClub === "RESPONSABLE" ? "is-lead" : ""} ${club.statut === "EN_ATTENTE" ? "is-pending" : ""}`}
        >
          {club.roleDansClub === "RESPONSABLE" && <Icon name="spark" size={12} />}
          {club.nomClub}
          {club.roleDansClub === "RESPONSABLE" && <em>Responsable</em>}
          {club.statut === "EN_ATTENTE" && <em>En attente</em>}
        </span>
      ))}
      {clubs.length > 3 && <span className="ws-chip">+{clubs.length - 3}</span>}
    </span>
  );
}

function UserActions({ account }) {
  const actions = [
    ["", "Voir", "eye"],
    ["/edit", "Modifier", "edit"],
    ["/manage", "Gérer", "settings"],
    ["/delete", "Supprimer", "trash"],
  ];
  return (
    <span className="ws-row-actions">
      {actions.map(([suffix, label, icon]) => (
        <a
          key={label}
          href={`#/admin/users/${account.id}${suffix}`}
          className={`button compact ${suffix === "/delete" ? "danger" : ""}`}
          aria-label={`${label} ${account.prenom} ${account.nom}`}
          title={label}
        >
          <Icon name={icon} size={15} />
          <span>{label}</span>
        </a>
      ))}
    </span>
  );
}

export function UsersList({ location }) {
  const initial = new URLSearchParams(location.split("?")[1] || "");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState(initial.get("role") || "");
  const [active, setActive] = useState(initial.get("actif") || "");
  const params = new URLSearchParams({ q: query });
  if (role) params.set("role", role);
  if (active) params.set("actif", active);
  const resource = useResource(`/admin/users?${params}`);
  return (
    <>
      <header className="page-heading row">
        <div>
          <h1>Utilisateurs</h1>
          <p>
            Tous les comptes de la communauté, leurs rôles et leurs clubs.
            Chaque action ouvre sa propre page.
          </p>
        </div>
      </header>
      <div className="filters ws-filters">
        <label>
          Rechercher
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nom, prénom ou e-mail"
            type="search"
          />
        </label>
        <label>
          Rôle
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="">Tous les rôles</option>
            {ROLES.map((name) => (
              <option key={name} value={name}>
                {ROLE_LABELS[name]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Accès
          <select value={active} onChange={(event) => setActive(event.target.value)}>
            <option value="">Tous</option>
            <option value="true">Actifs</option>
            <option value="false">Suspendus</option>
          </select>
        </label>
      </div>
      <ResourceState resource={resource}>
        <p className="ws-count" role="status">
          {resource.data?.length || 0} compte{resource.data?.length > 1 ? "s" : ""}
        </p>
        <div className="table-wrap ws-users-table">
          <table>
            <thead>
              <tr>
                <th>Utilisateur</th>
                <th>Rôle</th>
                <th>Clubs</th>
                <th>État</th>
                <th>Inscrit le</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {resource.data?.map((account) => (
                <tr key={account.id}>
                  <td>
                    <div className="member-name">
                      <Initials person={account} />
                      <div>
                        <a href={`#/admin/users/${account.id}`}>
                          {account.prenom} {account.nom}
                        </a>
                        <small>{account.email}</small>
                        {account.nomOrganisation && <small>{account.nomOrganisation}</small>}
                      </div>
                    </div>
                  </td>
                  <td data-label="Rôle">
                    <RoleBadge role={account.role} />
                  </td>
                  <td data-label="Clubs">
                    <ClubChips clubs={account.clubs} />
                  </td>
                  <td data-label="État">
                    <span className="ws-stack">
                      <Badge>{account.actif ? "Actif" : "Suspendu"}</Badge>
                      {!account.estVerifie && <Badge>Non vérifié</Badge>}
                    </span>
                  </td>
                  <td data-label="Inscrit le">{formatDay(account.dateCreation)}</td>
                  <td>
                    <UserActions account={account} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {resource.data?.length === 0 && (
          <p className="empty">Aucun compte ne correspond à ces filtres.</p>
        )}
      </ResourceState>
    </>
  );
}

function UserHeader({ account, current }) {
  const tabs = [
    ["", "Profil", "user"],
    ["/edit", "Modifier", "edit"],
    ["/manage", "Gestion", "settings"],
    ["/delete", "Supprimer", "trash"],
  ];
  return (
    <>
      <BackLink href="#/admin/users">Tous les utilisateurs</BackLink>
      <header className="card ws-identity">
        <Initials person={account} size="lg" />
        <div>
          <h1>
            {account.prenom} {account.nom}
          </h1>
          <p>{account.email}</p>
          <span className="ws-stack">
            <RoleBadge role={account.role} />
            <Badge>{account.actif ? "Actif" : "Suspendu"}</Badge>
            <Badge>{account.estVerifie ? "Vérifié" : "Non vérifié"}</Badge>
            {account.estMoi && <Badge>Votre compte</Badge>}
          </span>
        </div>
      </header>
      <nav className="ws-tabs" aria-label="Pages du compte">
        {tabs.map(([suffix, label, icon]) => (
          <a
            key={label}
            href={`#/admin/users/${account.id}${suffix}`}
            className={current === suffix ? "active" : ""}
            aria-current={current === suffix ? "page" : undefined}
          >
            <Icon name={icon} size={16} /> {label}
          </a>
        ))}
      </nav>
    </>
  );
}

function useAccount(id) {
  return useResource(`/admin/users/${id}`);
}

export function UserDetail({ id }) {
  const resource = useAccount(id);
  const account = resource.data;
  return (
    <ResourceState resource={resource}>
      {account && (
        <>
          <UserHeader account={account} current="" />
          <div className="ws-columns">
            <section className="card ws-panel">
              <h2>Informations</h2>
              <dl className="information-grid">
                <div><dt>Prénom</dt><dd>{account.prenom}</dd></div>
                <div><dt>Nom</dt><dd>{account.nom}</dd></div>
                <div><dt>Adresse</dt><dd>{account.email}</dd></div>
                <div><dt>Rôle global</dt><dd>{ROLE_LABELS[account.role]}</dd></div>
                <div><dt>Compte créé le</dt><dd>{formatDay(account.dateCreation)}</dd></div>
                <div><dt>Accès</dt><dd>{account.actif ? "Actif" : "Suspendu"}</dd></div>
                {account.role === "ETUDIANT" && (
                  <>
                    <div><dt>CNE / Apogée</dt><dd>{account.profile.cneApogee || "—"}</dd></div>
                    <div><dt>Filière</dt><dd>{account.profile.filiere || "—"}</dd></div>
                    <div><dt>Niveau</dt><dd>{account.profile.niveau || "—"}</dd></div>
                    <div>
                      <dt>Centres d’intérêt</dt>
                      <dd>{account.profile.centresInteret?.join(", ") || "—"}</dd>
                    </div>
                  </>
                )}
                {account.role === "ANNONCEUR" && (
                  <>
                    <div><dt>Organisme</dt><dd>{account.organisation.nomOrganisation || "—"}</dd></div>
                    <div><dt>Type</dt><dd>{account.organisation.typePartenaire || "—"}</dd></div>
                    <div><dt>Téléphone</dt><dd>{account.organisation.contactTel || "—"}</dd></div>
                  </>
                )}
              </dl>
            </section>
            <section className="card ws-panel">
              <h2>Clubs</h2>
              {account.clubs.length ? (
                <ul className="ws-list">
                  {account.clubs.map((club) => (
                    <li key={club.adhesionId}>
                      <span className="club-monogram ws-mini-logo">
                        <ClubAvatar club={club} size={18} />
                      </span>
                      <div>
                        <a href={`#/admin/clubs/${club.id}`}>{club.nomClub}</a>
                        <small>Demande du {formatDay(club.dateDemande)}</small>
                      </div>
                      <span className="ws-stack">
                        {club.roleDansClub === "RESPONSABLE" && club.statut === "ACCEPTE" && (
                          <span className="ws-chip is-lead">Responsable</span>
                        )}
                        <Badge>{club.statut}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ws-muted">Ce compte n’appartient à aucun club.</p>
              )}
            </section>
          </div>
          {account.role === "ETUDIANT" && (
            <section className="card ws-panel">
              <h2>Inscriptions aux événements</h2>
              {account.inscriptions.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>Événement</th><th>Date</th><th>Inscription</th><th>État de l’événement</th></tr>
                    </thead>
                    <tbody>
                      {account.inscriptions.map((registration) => (
                        <tr key={registration.id}>
                          <td>{registration.titre}</td>
                          <td data-label="Date">{dateTime(registration.dateHeureDebut)}</td>
                          <td data-label="Inscription"><Badge>{registration.statut}</Badge></td>
                          <td data-label="État de l’événement"><Badge>{registration.statutEvenement}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="ws-muted">Aucune inscription.</p>
              )}
            </section>
          )}
          {account.evenementsOrganises.length > 0 && (
            <section className="card ws-panel">
              <h2>Événements publiés comme annonceur</h2>
              <ul className="ws-list">
                {account.evenementsOrganises.map((event) => (
                  <li key={event.id}>
                    <div>
                      <strong>{event.titre}</strong>
                      <small>{dateTime(event.dateHeureDebut)}</small>
                    </div>
                    <Badge>{event.statut}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </ResourceState>
  );
}

export function UserEdit({ id }) {
  const resource = useAccount(id);
  const account = resource.data;
  return (
    <ResourceState resource={resource}>
      {account && (
        <>
          <UserHeader account={account} current="/edit" />
          <section className="card ws-panel ws-narrow">
            <h2>Modifier les informations</h2>
            <p className="ws-muted">
              L’adresse universitaire sert d’identifiant et ne peut pas être modifiée.
            </p>
            <Form
              key={account.id}
              submitLabel="Enregistrer les modifications"
              onSubmit={async (values) => {
                const body = Object.fromEntries(values);
                await api(`/admin/users/${account.id}`, { method: "PATCH", body });
                navigate(`/admin/users/${account.id}`);
                return "Informations du compte enregistrées.";
              }}
            >
              <div className="form-grid">
                <Field name="prenom" label="Prénom" required maxLength={120} defaultValue={account.prenom} />
                <Field name="nom" label="Nom" required maxLength={120} defaultValue={account.nom} />
              </div>
              <Field label="Adresse universitaire" name="emailAffiche" defaultValue={account.email} disabled />
              {account.role === "ETUDIANT" && (
                <div className="form-grid">
                  <Field name="cneApogee" label="CNE / Apogée" maxLength={100} defaultValue={account.profile.cneApogee || ""} />
                  <Field name="filiere" label="Filière" maxLength={200} defaultValue={account.profile.filiere || ""} />
                  <Field name="niveau" label="Niveau" maxLength={100} defaultValue={account.profile.niveau || ""} />
                </div>
              )}
              {account.role === "ANNONCEUR" && (
                <div className="form-grid">
                  <Field name="nomOrganisation" label="Organisme" required maxLength={200} defaultValue={account.organisation.nomOrganisation || ""} />
                  <Field name="typePartenaire" label="Type de partenaire" maxLength={120} defaultValue={account.organisation.typePartenaire || ""} />
                  <Field name="contactTel" label="Téléphone" maxLength={50} defaultValue={account.organisation.contactTel || ""} />
                </div>
              )}
            </Form>
          </section>
        </>
      )}
    </ResourceState>
  );
}

function responsibleClubs(account) {
  return account.clubs.filter(
    (club) => club.roleDansClub === "RESPONSABLE" && club.statut === "ACCEPTE",
  );
}

function ResponsibilityWarning({ clubs, action }) {
  return (
    <div className="ws-warning" role="alert">
      <Icon name="alert" size={20} />
      <div>
        <strong>Ce compte est responsable de club.</strong>
        <p>
          Avant de {action}, désignez un nouveau responsable pour :
        </p>
        <ul>
          {clubs.map((club) => (
            <li key={club.id}>
              <a href={`#/admin/clubs/${club.id}`}>
                {club.nomClub} : changer le responsable
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function UserManage({ id }) {
  const resource = useAccount(id);
  const account = resource.data;
  const [role, setRole] = useState(null);
  if (!account)
    return <ResourceState resource={resource}>{null}</ResourceState>;
  const selectedRole = role || account.role;
  const leads = responsibleClubs(account);
  const blocked = leads.length > 0 && account.role === "ETUDIANT" && selectedRole !== "ETUDIANT";
  return (
    <>
      <UserHeader account={account} current="/manage" />
      {account.estMoi ? (
        <section className="card ws-panel ws-narrow">
          <h2>Gestion du compte</h2>
          <p className="ws-muted">
            Par sécurité, vous ne pouvez ni changer votre propre rôle ni suspendre votre
            propre compte. Demandez à un autre administrateur.
          </p>
        </section>
      ) : (
        <section className="card ws-panel ws-narrow">
          <h2>Rôle et accès</h2>
          <p className="ws-muted">
            Un changement de rôle ou d’accès est notifié par e-mail à l’utilisateur
            et ferme ses sessions ouvertes.
          </p>
          <Form
            key={account.id}
            submitLabel="Appliquer"
            onSubmit={async (values) => {
              if (blocked) throw new Error("Désignez d’abord un nouveau responsable pour ses clubs.");
              const body = Object.fromEntries(values);
              body.actif = values.get("actif") === "true";
              await api(`/admin/users/${account.id}`, { method: "PATCH", body });
              resource.reload();
              return selectedRole !== account.role
                ? `Rôle « ${ROLE_LABELS[selectedRole]} » attribué. Un e-mail a été envoyé à ${account.email}.`
                : "Modifications enregistrées.";
            }}
          >
            <fieldset className="ws-role-picker">
              <legend>Rôle global</legend>
              {ROLES.map((name) => (
                <label key={name} className={selectedRole === name ? "is-selected" : ""}>
                  <input
                    type="radio"
                    name="role"
                    value={name}
                    checked={selectedRole === name}
                    onChange={() => setRole(name)}
                  />
                  <span>
                    <strong>{ROLE_LABELS[name]}</strong>
                    <small>{ROLE_DESCRIPTIONS[name]}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {blocked && <ResponsibilityWarning clubs={leads} action="changer son rôle" />}
            {selectedRole === "ANNONCEUR" && (
              <div className="form-grid">
                <Field name="nomOrganisation" label="Organisme (obligatoire)" required maxLength={200} defaultValue={account.organisation.nomOrganisation || ""} />
                <Field name="typePartenaire" label="Type de partenaire" maxLength={120} defaultValue={account.organisation.typePartenaire || ""} />
                <Field name="contactTel" label="Téléphone" maxLength={50} defaultValue={account.organisation.contactTel || ""} />
              </div>
            )}
            <label>
              Accès au compte
              <select name="actif" defaultValue={String(account.actif)}>
                <option value="true">Actif, peut se connecter</option>
                <option value="false">Suspendu, connexion bloquée</option>
              </select>
            </label>
          </Form>
        </section>
      )}
      <section className="card ws-panel ws-narrow">
        <h2>Responsabilités de club</h2>
        {leads.length ? (
          <ul className="ws-list">
            {leads.map((club) => (
              <li key={club.id}>
                <span className="club-monogram ws-mini-logo">
                  <ClubAvatar club={club} size={18} />
                </span>
                <div>
                  <strong>{club.nomClub}</strong>
                  <small>Responsable</small>
                </div>
                <a className="button compact" href={`#/admin/clubs/${club.id}`}>
                  Gérer le club
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ws-muted">
            Aucun club. Les responsables se désignent depuis la{" "}
            <a href="#/admin/clubs">page de gestion d’un club</a>.
          </p>
        )}
      </section>
    </>
  );
}

export function UserDelete({ id }) {
  const resource = useAccount(id);
  const account = resource.data;
  const [confirmed, setConfirmed] = useState(false);
  if (!account)
    return <ResourceState resource={resource}>{null}</ResourceState>;
  const leads = responsibleClubs(account);
  const hasEvents = account.evenementsOrganises.length > 0;
  const blocked = account.estMoi || leads.length > 0 || hasEvents;
  return (
    <>
      <UserHeader account={account} current="/delete" />
      <section className="card ws-panel ws-narrow ws-danger-zone">
        <h2>Supprimer définitivement ce compte</h2>
        <p>
          Cette action est irréversible. Seront supprimés : le compte, ses{" "}
          <strong>{account.inscriptions.length}</strong> inscription
          {account.inscriptions.length > 1 ? "s" : ""} et ses{" "}
          <strong>{account.clubs.length}</strong> adhésion
          {account.clubs.length > 1 ? "s" : ""}. L’utilisateur sera prévenu par e-mail.
        </p>
        {account.estMoi && (
          <div className="ws-warning" role="alert">
            <Icon name="alert" size={20} />
            <p>Vous ne pouvez pas supprimer votre propre compte.</p>
          </div>
        )}
        {leads.length > 0 && (
          <ResponsibilityWarning clubs={leads} action="supprimer ce compte" />
        )}
        {hasEvents && (
          <div className="ws-warning" role="alert">
            <Icon name="alert" size={20} />
            <p>
              Cet annonceur a publié des événements. Pour conserver leur historique,{" "}
              <a href={`#/admin/users/${account.id}/manage`}>suspendez son accès</a> plutôt
              que de supprimer le compte.
            </p>
          </div>
        )}
        {!blocked && (
          <>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              Je confirme vouloir supprimer le compte de {account.prenom} {account.nom}.
            </label>
            <div className="row ws-actions-row">
              <a className="button" href={`#/admin/users/${account.id}`}>
                Annuler
              </a>
              <Action
                className="danger"
                success="Compte supprimé."
                disabled={!confirmed}
                onClick={async () => {
                  await api(`/admin/users/${account.id}`, { method: "DELETE" });
                  navigate("/admin/users");
                }}
              >
                <Icon name="trash" size={16} /> Supprimer définitivement
              </Action>
            </div>
          </>
        )}
      </section>
    </>
  );
}

/* ───────────────────────── Clubs ───────────────────────── */

export function AdminClubs() {
  const resource = useResource("/admin/clubs");
  const [query, setQuery] = useState("");
  const clubs = (resource.data || []).filter((club) =>
    club.nomClub.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <header className="page-heading row">
        <div>
          <h1>Clubs</h1>
          <p>Les clubs officiels, leurs responsables et leur activité.</p>
        </div>
        <a className="button primary" href="#/admin/clubs/new">
          <Icon name="plus" size={17} /> Créer un club
        </a>
      </header>
      <div className="filters ws-filters">
        <label>
          Rechercher
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nom du club"
          />
        </label>
      </div>
      <ResourceState resource={resource}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Club</th>
                <th>Responsable(s)</th>
                <th>Membres</th>
                <th>Demandes</th>
                <th>Événements</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {clubs.map((club) => (
                <tr key={club.id}>
                  <td>
                    <div className="member-name">
                      <span className="club-monogram ws-mini-logo">
                        <ClubAvatar club={club} size={18} />
                      </span>
                      <div>
                        <a href={`#/admin/clubs/${club.id}`}>{club.nomClub}</a>
                        <small>{club.categorie}</small>
                      </div>
                    </div>
                  </td>
                  <td data-label="Responsable(s)">
                    {club.responsables?.length ? (
                      club.responsables.map((manager) => (
                        <a key={manager.id} className="ws-block-link" href={`#/admin/users/${manager.id}`}>
                          {manager.prenom} {manager.nom}
                        </a>
                      ))
                    ) : (
                      <span className="ws-chip is-pending">À désigner</span>
                    )}
                  </td>
                  <td data-label="Membres">{club.nombreMembres}</td>
                  <td data-label="Demandes">{club.demandesEnAttente}</td>
                  <td data-label="Événements">
                    {club.evenementsAVenir} à venir
                    <small>{club.evenementsTotal} au total</small>
                  </td>
                  <td data-label="Statut">
                    <Badge>{club.statutActif ? "Actif" : "Archivé"}</Badge>
                  </td>
                  <td>
                    <a className="button compact" href={`#/admin/clubs/${club.id}`}>
                      <Icon name="settings" size={15} /> Gérer
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {clubs.length === 0 && <p className="empty">Aucun club ne correspond.</p>}
      </ResourceState>
    </>
  );
}

function ClubFields({ club = {} }) {
  return (
    <>
      <Field name="nomClub" label="Nom du club" required maxLength={200} defaultValue={club.nomClub || ""} />
      <div className="form-grid">
        <Field name="categorie" label="Catégorie" required maxLength={120} defaultValue={club.categorie || ""} />
        <label>
          Visibilité
          <select name="statutActif" defaultValue={String(club.statutActif ?? true)}>
            <option value="true">Actif, visible dans l’annuaire</option>
            <option value="false">Archivé, masqué</option>
          </select>
        </label>
      </div>
      <label>
        Description
        <textarea name="description" rows={5} required maxLength={20000} defaultValue={club.description || ""} />
      </label>
      <div className="form-grid">
        <Field name="logoUrl" label="URL du logo (facultative)" defaultValue={club.logoUrl || ""} />
        <Field name="logoFile" label="Importer un logo (PNG ou JPEG, 2 Mo)" type="file" accept="image/png,image/jpeg" />
      </div>
      <Field name="contact" label="Contact du club" maxLength={500} defaultValue={club.contact || ""} />
      <label>
        Bureau du club
        <textarea name="bureau" maxLength={1000} defaultValue={club.bureau || ""} />
      </label>
    </>
  );
}

async function clubBody(values) {
  const body = Object.fromEntries(values);
  body.logoUrl = await uploadImage(values.get("logoFile"), body.logoUrl);
  delete body.logoFile;
  body.statutActif = values.get("statutActif") === "true";
  return body;
}

function StudentSelect({ name, label, students, exclude = [], required = true }) {
  return (
    <label>
      {label}
      <select name={name} required={required} defaultValue="">
        <option value="">Choisir un étudiant vérifié</option>
        {students
          .filter((student) => student.estVerifie && !exclude.includes(student.id))
          .map((student) => (
            <option key={student.id} value={student.id}>
              {student.prenom} {student.nom} ({student.email})
            </option>
          ))}
      </select>
    </label>
  );
}

export function AdminClubNew() {
  const students = useResource("/admin/users?role=ETUDIANT&actif=true");
  return (
    <>
      <BackLink href="#/admin/clubs">Tous les clubs</BackLink>
      <header className="page-heading">
        <h1>Nouveau club</h1>
        <p>Un club officiel a toujours au moins un étudiant responsable.</p>
      </header>
      <section className="card ws-panel ws-narrow">
        <Form
          submitLabel="Créer le club"
          onSubmit={async (values) => {
            const body = await clubBody(values);
            const club = await api("/admin/clubs", { method: "POST", body });
            navigate(`/admin/clubs/${club.id}`);
            return `Club « ${club.nomClub} » créé. Le responsable a été prévenu par e-mail.`;
          }}
        >
          <ClubFields />
          <StudentSelect name="responsableId" label="Étudiant responsable" students={students.data || []} />
          <p className="field-hint">L’étudiant désigné recevra un e-mail de nomination.</p>
        </Form>
      </section>
    </>
  );
}

export function AdminClubPage({ id }) {
  const clubs = useResource("/admin/clubs");
  const members = useResource(`/admin/clubs/${id}/memberships`);
  const students = useResource("/admin/users?role=ETUDIANT&actif=true");
  const [replacing, setReplacing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const club = clubs.data?.find((item) => item.id === id);
  const reload = () => {
    clubs.reload();
    members.reload();
  };
  if (clubs.data && !club)
    return (
      <>
        <BackLink href="#/admin/clubs">Tous les clubs</BackLink>
        <p className="empty">Ce club est introuvable.</p>
      </>
    );
  return (
    <ResourceState resource={clubs}>
      {club && (
        <>
          <BackLink href="#/admin/clubs">Tous les clubs</BackLink>
          <header className="card ws-identity">
            <span className="club-monogram ws-logo-lg">
              <ClubAvatar club={club} size={34} />
            </span>
            <div>
              <h1>{club.nomClub}</h1>
              <p>{club.categorie}</p>
              <span className="ws-stack">
                <Badge>{club.statutActif ? "Actif" : "Archivé"}</Badge>
                <span className="ws-chip">{club.nombreMembres} membres</span>
                <span className="ws-chip">{club.evenementsTotal} événements</span>
              </span>
            </div>
            {club.statutActif && (
              <a className="button" href={`#/clubs/${club.id}`}>
                Page publique <Icon name="arrow" size={15} />
              </a>
            )}
          </header>

          <section className="card ws-panel">
            <h2>Responsables</h2>
            <p className="ws-muted">
              Un club garde toujours au moins un responsable. Pour supprimer le compte
              d’un responsable, remplacez-le d’abord ici. Chaque changement est notifié
              par e-mail.
            </p>
            <ul className="ws-list">
              {(club.responsables || []).map((manager) => (
                <li key={manager.id}>
                  <Initials person={manager} />
                  <div>
                    <a href={`#/admin/users/${manager.id}`}>
                      {manager.prenom} {manager.nom}
                    </a>
                    <small>{manager.email}</small>
                  </div>
                  <span className="ws-row-actions">
                    <button type="button" className="compact" onClick={() => setReplacing(manager)}>
                      Remplacer
                    </button>
                    {club.responsables.length > 1 && (
                      <Action
                        className="compact"
                        success="Responsable retiré."
                        confirm={`Retirer ${manager.prenom} ${manager.nom} des responsables ?`}
                        onClick={async () => {
                          await api(`/admin/clubs/${club.id}/responsible/${manager.id}`, { method: "DELETE" });
                          reload();
                        }}
                      >
                        Retirer
                      </Action>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {replacing && (
              <div className="ws-subform">
                <h3>
                  Remplacer {replacing.prenom} {replacing.nom}
                </h3>
                <Form
                  key={replacing.id}
                  submitLabel="Confirmer le remplacement"
                  onSubmit={async (values) => {
                    await api(`/admin/clubs/${club.id}/responsible`, {
                      method: "PUT",
                      body: { etudiantId: values.get("etudiantId"), remplaceId: replacing.id },
                    });
                    setReplacing(null);
                    reload();
                    return "Responsable remplacé.";
                  }}
                >
                  <StudentSelect
                    name="etudiantId"
                    label="Nouveau responsable"
                    students={students.data || []}
                    exclude={(club.responsables || []).map((manager) => manager.id)}
                  />
                  <p className="field-hint">
                    {replacing.prenom} reste membre du club, sans droits de gestion.
                  </p>
                </Form>
                <button type="button" onClick={() => setReplacing(null)}>
                  Annuler
                </button>
              </div>
            )}
            <details className="ws-subform">
              <summary>Ajouter un co-responsable</summary>
              <Form
                submitLabel="Désigner"
                onSubmit={async (values) => {
                  await api(`/admin/clubs/${club.id}/responsible`, {
                    method: "PUT",
                    body: { etudiantId: values.get("etudiantId") },
                  });
                  reload();
                  return "Responsable ajouté.";
                }}
              >
                <StudentSelect
                  name="etudiantId"
                  label="Étudiant"
                  students={students.data || []}
                  exclude={(club.responsables || []).map((manager) => manager.id)}
                />
              </Form>
            </details>
          </section>

          <section className="card ws-panel">
            <h2>Fiche du club</h2>
            <Form
              key={club.id}
              submitLabel="Enregistrer la fiche"
              onSubmit={async (values) => {
                const body = await clubBody(values);
                body.responsableId = null;
                await api(`/admin/clubs/${club.id}`, { method: "PUT", body });
                reload();
                return "Fiche enregistrée.";
              }}
            >
              <ClubFields club={club} />
            </Form>
          </section>

          <section className="card ws-panel">
            <h2>Membres</h2>
            <p className="ws-muted">
              Consultation seule : les demandes sont traitées par les responsables du club.
            </p>
            <ResourceState resource={members}>
              {members.data?.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>Étudiant</th><th>Rôle</th><th>État</th><th>Depuis</th></tr>
                    </thead>
                    <tbody>
                      {members.data.map((member) => (
                        <tr key={member.id}>
                          <td>
                            <a href={`#/admin/users/${member.etudiantId}`}>
                              {member.prenom} {member.nom}
                            </a>
                            <small>{member.email}</small>
                          </td>
                          <td data-label="Rôle">{member.roleDansClub === "RESPONSABLE" ? "Responsable" : "Membre"}</td>
                          <td data-label="État"><Badge>{member.statut}</Badge></td>
                          <td data-label="Depuis">{formatDay(member.dateDemande)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="ws-muted">Aucun membre pour le moment.</p>
              )}
            </ResourceState>
          </section>

          <section className="card ws-panel ws-danger-zone">
            <h2>Supprimer le club</h2>
            {club.evenementsTotal > 0 ? (
              <p>
                Ce club possède {club.evenementsTotal} événement
                {club.evenementsTotal > 1 ? "s" : ""}. Pour conserver leur historique,
                archivez-le depuis la fiche (Visibilité : Archivé).
              </p>
            ) : (
              <>
                <p>
                  Supprime définitivement le club et ses {club.nombreMembres} adhésion
                  {club.nombreMembres > 1 ? "s" : ""}. Cette action est irréversible.
                </p>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={confirmDelete}
                    onChange={(event) => setConfirmDelete(event.target.checked)}
                  />
                  Je confirme la suppression de « {club.nomClub} ».
                </label>
                <Action
                  className="danger"
                  success="Club supprimé."
                  disabled={!confirmDelete}
                  onClick={async () => {
                    await api(`/admin/clubs/${club.id}`, { method: "DELETE" });
                    navigate("/admin/clubs");
                  }}
                >
                  <Icon name="trash" size={16} /> Supprimer le club
                </Action>
              </>
            )}
          </section>
        </>
      )}
    </ResourceState>
  );
}
