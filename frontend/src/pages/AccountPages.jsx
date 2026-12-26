import { useEffect, useRef, useState } from "react";
import { Icon } from "../ui/Icons.jsx";
import { Stub } from "../campus/Ticket.jsx";
import { AuthLayout } from "../ui/AuthLayout.jsx";
import { AuthField } from "../ui/AuthField.jsx";
import { api, dateTime, navigate, uploadImage } from "../api.js";
import { useResource } from "../hooks.js";
import { Action, Badge, Field, Form, ResourceState } from "../components.jsx";
const formationsParNiveau = {
  "Tronc commun": [
    "Physique-Chimie (PC)",
    "Mathématiques-Informatique (MI)",
    "Biosciences-Géosciences (BG)",
    "Géographie (Géo)",
    "Études Arabes (EA)",
    "Gestion (Ges)",
    "Études françaises (EF)",
    "English Studies (ES)",
  ],

  "Licence": [
    "Physique moderne et énergie renouvelable",
    "Physique appliquée",
    "Chimie analytique et environnement",
    "Chimie des matériaux et métrologie",
    "Biotechnologie, Environnement et Santé",
    "Aménagement du territoire, gestion des ressources et développement durable",
    "Ingénierie informatique et intelligence artificielle",
    "Sciences Mathématiques et Applications",
    "Comptabilité, fiscalité et finance",
    "Didactique de la langue arabe",
    "Littérature et linguistique",
  ],

  "Licence d'excellence": [
    "Physique médicale",
    "Sciences de l'information et intelligence artificielle (SIIA)",
    "Géologie minière et substances utiles",
    "Géologie minière hydrique et énergie renouvelable",
    "Management et Gouvernance des Territoires",
  ],
"Master d'excellence": [
    "Physique médicale",
    "Sciences de l'information et intelligence artificielle (SIIA)",
    "Géologie minière et substances utiles",
    "Géologie minière hydrique et énergie renouvelable",
    "Management et Gouvernance des Territoires",
  ],
  "Master": [
    "Matériaux et énergie (MME)",
    "Chimie des matériaux appliqués et nanotechnologie (MCMAN)",
    "Chimie analytique eau et environnement (MCAEE)",
    "Écotoxicologie et Biotechnologie Appliquée (MEBA)",
    "Gestion du territoire et développement durable (MGT2D)",
    "Administration et management des organisations (MAMO)",
    "Littérature, société et culture (MLSC)",
  ],
};

export function AuthPage({ mode = "login", onAuthenticated, returnTo }) {
  const email = sessionStorage.getItem("campus360:verificationEmail") || "";
  // Drafts live only while this authentication view is mounted, never in storage.
  const [drafts, setDrafts] = useState({});
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [mode]);
  function draft(name, fallback = "") {
    return {
      value: drafts[mode]?.[name] ?? fallback,
      onChange: (event) => {
        const value = event.target.value;
        setDrafts((current) => ({
          ...current,
          [mode]: { ...current[mode], [name]: value },
        }));
      },
    };
  }
  async function submit(values) {
    const body = Object.fromEntries(values);
    if (mode === "register") {
      await api("/auth/register", { method: "POST", body });
      sessionStorage.setItem("campus360:verificationEmail", body.email);
      navigate("/verify");
      return "Compte créé. Un code de vérification a été envoyé à " + body.email + ".";
    }
    if (mode === "verify") {
      await api("/auth/verify", { method: "POST", body });
      navigate("/login");
      return "Adresse vérifiée. Vous pouvez maintenant vous connecter.";
    }
    if (mode === "forgot") {
      await api("/auth/password/forgot", { method: "POST", body });
      sessionStorage.setItem("campus360:verificationEmail", body.email);
      navigate("/reset");
      return "Si un compte existe pour cette adresse, un code vient d’être envoyé.";
    }
    if (mode === "reset") {
      await api("/auth/password/reset", { method: "POST", body });
      sessionStorage.setItem("campus360:passwordReset", "1");
      navigate("/login");
      return "Mot de passe modifié. Connectez-vous avec le nouveau.";
    }
    const user = await api("/auth/session", { method: "POST", body });
    onAuthenticated(user);
   const target =
  user.role === "ADMINISTRATEUR" || user.role === "ANNONCEUR"
    ? "/home"
    : returnTo ||
      sessionStorage.getItem("campus360:returnTo") ||
      "/dashboard";
    sessionStorage.removeItem("campus360:returnTo");
    navigate(
      target.startsWith("/") && !target.startsWith("//") ? target : "/events",
    );
    return `Bienvenue, ${user.prenom} !`;
  }
  const titles = {
    login: "Connexion",
    register: "Créer mon compte",
    verify: "Vérifier mon adresse",
    forgot: "Recevoir un code",
    reset: "Changer mon mot de passe",
  };
  const headings = {
    forgot: "Mot de passe oublié",
    reset: "Nouveau mot de passe",
  };
  const passwordChanged =
    mode === "login" && sessionStorage.getItem("campus360:passwordReset");
  useEffect(() => {
    if (passwordChanged) sessionStorage.removeItem("campus360:passwordReset");
  }, [passwordChanged]);
  return (
    <AuthLayout>
      <section className="auth-card card">
        <h1 ref={heading} tabIndex={-1}>
          {mode === "login" ? "Bienvenue sur Campus360" : headings[mode] || titles[mode]}
        </h1>
        {mode === "login" && (
          <p className="auth-description">
            Connectez-vous à votre espace universitaire.
          </p>
        )}
        {passwordChanged && (
          <p role="status" className="auth-description">
            Mot de passe modifié. Connectez-vous avec le nouveau.
          </p>
        )}
        {mode === "register" && (
          <p>Utilisez votre adresse universitaire @usms.ac.ma.</p>
        )}
        {mode === "forgot" && (
          <p>
            Saisissez votre adresse universitaire : si un compte existe, vous
            recevrez un code à six chiffres valable 30 minutes.
          </p>
        )}
        {mode === "reset" && (
          <p>
            Saisissez le code reçu par e-mail et choisissez un nouveau mot de
            passe.
          </p>
        )}
        {mode === "verify" && (
          <p>
            Saisissez le code à six chiffres reçu par e-mail sur votre adresse
            universitaire. Il reste valable 24 heures.
          </p>
        )}
        <Form key={mode} onSubmit={submit} submitLabel={titles[mode]}>
          {mode === "register" && (
            <>
              <Field
                name="prenom"
                label="Prénom"
                {...draft("prenom")}
                required
                maxLength={120}
                autoComplete="given-name"
              />
              <Field
                name="nom"
                label="Nom"
                {...draft("nom")}
                required
                maxLength={120}
                autoComplete="family-name"
              />
              <Field
                name="cneApogee"
                label="CNE / Apogée (facultatif)"
                {...draft("cneApogee")}
                maxLength={100}
              />
            </>
          )}
          <AuthField
            name="email"
            label="Adresse universitaire"
            icon="mail"
            type="email"
            {...draft("email", email)}
            placeholder="prenom.nom@usms.ac.ma"
            required
            autoComplete="email"
            maxLength={254}
          />
          {(mode === "verify" || mode === "reset") && (
            <AuthField
              name="code"
              label="Code de vérification"
              icon="shield"
              {...draft("code")}
              placeholder="000000"
              required
              pattern="[0-9]{6}"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
            />
          )}
          {mode !== "verify" && mode !== "forgot" && (
            <AuthField
              name="motDePasse"
              label={mode === "reset" ? "Nouveau mot de passe" : "Mot de passe"}
              icon="lock"
              type="password"
              {...draft("motDePasse")}
              placeholder={
                mode === "login" ? "Votre mot de passe" : "8 caractères minimum"
              }
              required
              minLength={mode === "login" ? undefined : 8}
              maxLength={72}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
          )}
        </Form>
        {mode === "login" && (
          <div className="auth-links">
            <p>
              Nouveau sur Campus360 ?<br />
              <a href="#/register">Créer un compte universitaire</a>
            </p>
            <a href="#/forgot">Mot de passe oublié ?</a>
            <a href="#/verify">Vérifier mon adresse e-mail</a>
          </div>
        )}
        {(mode === "forgot" || mode === "reset") && (
          <p>
            {mode === "reset" && (
              <>
                <a href="#/forgot">Renvoyer un code</a>
                {" ou "}
              </>
            )}
            <a href="#/login">Retour à la connexion</a>
          </p>
        )}
        {mode === "register" && (
          <p>
            <a href="#/login">J’ai déjà un compte</a>
          </p>
        )}
        {mode === "verify" && (
          <Form
            key="resend"
            className="auth-resend"
            submitLabel="Renvoyer un code"
            onSubmit={async (values) => {
              await api("/auth/verification/resend", {
                method: "POST",
                body: Object.fromEntries(values),
              });
              return "Si le compte attend une vérification, un nouveau code sera envoyé.";
            }}
          >
            <AuthField
              name="email"
              label="Adresse pour le renvoi"
              icon="mail"
              type="email"
              {...draft("resendEmail", email)}
              required
            />
          </Form>
        )}
        <p className="auth-security">
          <Icon name="lock" size={14} /> Réservé aux adresses universitaires @usms.ac.ma
        </p>
      </section>
    </AuthLayout>
  );
}


export function StudentProfile({ user, onChanged }) {
  const profile = user.profile || {};
  const interests = profile.centresInteret || [];

  const [niveau, setNiveau] = useState(profile.niveau || "");
  const [filiere, setFiliere] = useState(profile.filiere || "");

  // Si le profil n'est pas encore complété, afficher directement le formulaire.
  const [editing, setEditing] = useState(
    !profile.niveau || !profile.filiere
  );

  return (
    <>
      <header className="page-heading">
        <h1>Mon profil</h1>
        <p>Retrouvez et gérez vos informations personnelles et académiques.</p>
      </header>

      <div className="detail-layout profile-layout">
        <section className="card profile-editor">

          {/* Identité */}
          <div className="profile-identity">
            {profile.photoProfil ? (
              <img
                className="profile-photo"
                src={profile.photoProfil}
                alt="Ma photo de profil"
              />
            ) : (
              <span className="profile-initials">
                {user.prenom[0]}
                {user.nom[0]}
              </span>
            )}

            <h2>{user.prenom} {user.nom}</h2>
            <p>{user.email}</p>
            <p>CNE / Apogée : {profile.cneApogee || "Non renseigné"}</p>
          </div>

          {editing ? (
            <>
              <h3>Informations académiques</h3>

              <Form
                key={`${user.id}-${editing}`}
                onSubmit={async (values) => {
                  const photoProfil = values.get("removePhoto")
                    ? ""
                    : await uploadImage(
                        values.get("photoFile"),
                        profile.photoProfil
                      );

                  const updated = await api("/me/profile", {
                    method: "PATCH",
                    body: {
                      filiere: values.get("filiere"),
                      niveau: values.get("niveau"),
                      centresInteret: values
                        .get("centresInteret")
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean),
                      photoProfil,
                    },
                  });

                  onChanged(updated);

                  setNiveau(updated.profile?.niveau || values.get("niveau"));
                  setFiliere(updated.profile?.filiere || values.get("filiere"));

                  setEditing(false);

                  return "Profil enregistré avec succès.";
                }}
              >
                <div className="form-group">
                  <label htmlFor="niveau">Niveau d'études *</label>

                  <select
                    id="niveau"
                    name="niveau"
                    value={niveau}
                    onChange={(e) => {
                      setNiveau(e.target.value);
                      setFiliere("");
                    }}
                    required
                  >
                    <option value="">Sélectionner votre niveau</option>

                    {Object.keys(formationsParNiveau).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Formation / Filière *</label>

                  {!formationsParNiveau[niveau] ? (
                    <p>Veuillez d'abord sélectionner votre niveau.</p>
                  ) : (
                    <div className="formations-list">
                      {formationsParNiveau[niveau].map((formation) => (
                        <label
                          key={formation}
                          className="formation-option"
                        >
                          <input
                            type="radio"
                            name="filiere"
                            value={formation}
                            checked={filiere === formation}
                            onChange={(e) => setFiliere(e.target.value)}
                            required
                          />
                          <span>{formation}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <Field
                  label="Centres d’intérêt (séparés par des virgules)"
                  name="centresInteret"
                  defaultValue={interests.join(", ")}
                />

                <Field
                  label="Photo de profil (PNG ou JPEG, 2 Mo maximum)"
                  name="photoFile"
                  type="file"
                  accept="image/png,image/jpeg"
                />

                {profile.photoProfil && (
                  <label className="checkbox">
                    <input name="removePhoto" type="checkbox" />
                    Supprimer ma photo
                  </label>
                )}

                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setNiveau(profile.niveau || "");
                    setFiliere(profile.filiere || "");
                    setEditing(false);
                  }}
                >
                  Annuler
                </button>
              </Form>
            </>
          ) : (
            <div className="profile-summary">
              <div className="profile-summary-heading">
                <div>
                  <h3>Informations académiques</h3>
                  <p>Voici les informations enregistrées dans votre profil.</p>
                </div>

                <button
                  type="button"
                  className="button primary"
                  onClick={() => setEditing(true)}
                >
                  <Icon name="edit" size={16} />
                  Modifier mon profil
                </button>
              </div>

              <div className="profile-info-grid">
                <div className="profile-info-item">
                  <span>Niveau d'études</span>
                  <strong>{profile.niveau || "Non renseigné"}</strong>
                </div>

                <div className="profile-info-item">
                  <span>Formation / Filière</span>
                  <strong>{profile.filiere || "Non renseignée"}</strong>
                </div>
              </div>

              <div className="profile-interests">
                <h4>Centres d’intérêt</h4>

                {interests.length > 0 ? (
                  <div className="profile-interest-tags">
                    {interests.map((interest, index) => (
                      <Badge key={`${interest}-${index}`}>
                        {interest}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p>Aucun centre d’intérêt renseigné.</p>
                )}
              </div>
            </div>
          )}
        </section>

       {/* Mes clubs - cartes modernes */}
<section className="profile-clubs-section">
  <div className="profile-clubs-heading">
    <div>
      <h3>Mes clubs</h3>
      <p>Les clubs dont vous êtes membre.</p>
    </div>

    <a href="#/clubs" className="profile-clubs-discover">
      Découvrir les clubs
    </a>
  </div>

  {user.clubs.length === 0 ? (
    <div className="profile-clubs-empty">
      <Icon name="users" size={26} />
      <p>Vous n’avez pas encore rejoint de club.</p>
      <a href="#/clubs">Explorer les clubs universitaires</a>
    </div>
  ) : (
    <div className="profile-clubs-list">
      {user.clubs.map((club) => (
        <article className="profile-club-card" key={club.id}>
          <div className="profile-club-top">
            <div className="profile-club-avatar">
              <Icon name="users" size={25} />
            </div>

            <Badge>
              {club.roleDansClub === "RESPONSABLE"
                ? "Responsable"
                : "Membre"}
            </Badge>
          </div>

          <h4>{club.nomClub}</h4>

          <div className="profile-club-footer">
            <span>
              <Icon name="users" size={16} />
              Mon adhésion
            </span>

            {club.statutActif ? (
              <a href={`#/clubs/${club.id}`}>
                Voir la page du club
              </a>
            ) : (
              <span className="profile-club-inactive">
                Club indisponible
              </span>
            )}
          </div>
        </article>
      ))}
    </div>
  )}
</section>
      </div>
    </>
  );
}

export function Memberships() {
  const resource = useResource("/me/memberships");
  const labels = {
    EN_ATTENTE: "En attente",
    ACCEPTE: "Membre",
    REFUSE: "Refusée",
  };
  return (
    <>
      <header className="page-heading row">
        <div>
          <h1>Mes adhésions</h1>
          <p>L’état de vos demandes et les clubs dont vous êtes membre.</p>
        </div>
        <a className="button primary" href="#/clubs">
          <Icon name="plus" size={16} /> Découvrir les clubs
        </a>
      </header>
      <ResourceState resource={resource}>
        <div className="grid">
          {resource.data?.map((membership) => (
            <article className="card membership-card" key={membership.id}>
              <span className="club-monogram">
                <Icon name="users" size={25} />
              </span>
              <h2>
                {membership.statutActif ? (
                  <a href={`#/clubs/${membership.clubId}`}>
                    {membership.nomClub}
                  </a>
                ) : (
                  membership.nomClub
                )}
              </h2>
              <Badge>{labels[membership.statut]}</Badge>
              <p>Demande du {dateTime(membership.dateDemande)}</p>
            </article>
          ))}
        </div>
        {resource.data?.length === 0 && (
          <p className="empty">
            Aucune demande d’adhésion. <a href="#/clubs">Découvrir les clubs</a>
          </p>
        )}
      </ResourceState>
    </>
  );
}


export function Planning({ registrationsOnly = false, title = "Mon planning" }) {
  const resource = useResource(
    registrationsOnly ? "/me/registrations" : "/events",
  );

  const [period, setPeriod] = useState("all");
  const [viewMonth, setViewMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState("");

  const dateKey = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const events = (resource.data || [])
    .map((item) =>
      registrationsOnly
        ? { event: item.evenement, registration: item }
        : { event: item, registration: null },
    )
    .filter(({ event }) => event && event.dateHeureDebut);

  const todayKey = dateKey(new Date());

  const getEventDate = (event) => {
    const date = new Date(event.dateHeureDebut);
    return Number.isNaN(date.getTime()) ? "" : dateKey(date);
  };

  const calendarEvents = events.filter(({ event }) => {
    const key = getEventDate(event);
    if (!key) return false;

    if (period === "past") return key < todayKey;
    if (period === "upcoming") return key >= todayKey;
    return true;
  });

  const monthStart = new Date(
    viewMonth.getFullYear(),
    viewMonth.getMonth(),
    1,
  );

  const firstWeekday = (monthStart.getDay() + 6) % 7;
  const daysInMonth = new Date(
    viewMonth.getFullYear(),
    viewMonth.getMonth() + 1,
    0,
  ).getDate();

  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const calendarDays = Array.from({ length: totalCells }, (_, index) => {
    const date = new Date(
      viewMonth.getFullYear(),
      viewMonth.getMonth(),
      index - firstWeekday + 1,
    );

    return {
      date,
      key: dateKey(date),
      currentMonth: date.getMonth() === viewMonth.getMonth(),
    };
  });

  // Sans jour choisi, la liste montre tout le mois affiché : sur téléphone, la grille n'a que des points.
  const selectedEvents = calendarEvents
    .filter(({ event }) =>
      selectedDate
        ? getEventDate(event) === selectedDate
        : getEventDate(event).startsWith(dateKey(monthStart).slice(0, 7)),
    )
    .sort((a, b) => a.event.dateHeureDebut.localeCompare(b.event.dateHeureDebut));

  const monthTitle = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(viewMonth);

  if (registrationsOnly) {
    return (
      <>
        <header className="page-heading row">
          <div>
            <h1>Mes inscriptions</h1>
            <p>Retrouvez vos réservations et gérez vos inscriptions.</p>
          </div>
          <a className="button" href="#/events">
            <Icon name="calendar" size={16} /> Explorer les événements
          </a>
        </header>

        <ResourceState resource={resource}>
          <div className="registration-list">
            {(resource.data || []).map((registration) => {
              const event = registration.evenement;
              if (!event) return null;

              return (
                <article
                  className="card registration-card"
                  key={registration.id}
                >
                  <div className="registration-art">
                    <Stub event={event} booked={registration.statut === "CONFIRMEE"} />
                  </div>

                  <div className="registration-content">
                    <Badge>
                      {registration.statut === "CONFIRMEE"
                        ? event.passe
                          ? "Terminée"
                          : "Confirmée"
                        : "Annulée"}
                    </Badge>

                    <h2>
                      {event.statut === "PUBLIE" ? (
                        <a href={`#/events/${event.id}`}>
                          {event.titre}
                        </a>
                      ) : (
                        event.titre
                      )}
                    </h2>

                    <p className="icon-line">
                      <Icon name="clock" size={16} />
                      {dateTime(
                        event.dateHeureDebut,
                        event.dateHeureDebutCampus,
                      )}
                    </p>

                    <p className="icon-line">
                      <Icon name="pin" size={16} />
                      {event.lieu}
                    </p>

                    {event.statut === "ANNULE" && (
                      <p className="status-note">
                        Événement annulé par l’organisation.
                      </p>
                    )}
                    {event.statut === "SUSPENDU" && (
                      <p className="status-note">
                        Événement temporairement suspendu. Votre inscription est
                        conservée.
                      </p>
                    )}

                    {registration.statut === "CONFIRMEE" && !event.passe && (
                      <Action
                        success="Inscription annulée."
                        confirm="Annuler votre inscription à cet événement ?"
                        onClick={async () => {
                          await api(
                            `/me/registrations/${registration.id}`,
                            { method: "DELETE" },
                          );
                          resource.reload();
                        }}
                      >
                        Annuler mon inscription
                      </Action>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {resource.data?.length === 0 && (
            <div className="empty">
              <h3>Aucune inscription</h3>
              <p>Découvrez les événements du campus.</p>
              <a href="#/events">Parcourir les événements</a>
            </div>
          )}
        </ResourceState>
      </>
    );
  }

  return (
    <>
      <header className="page-heading row">
        <div>
          <h1>{title}</h1>
          <p>
            Tous les événements du campus, mois par mois.
          </p>
        </div>

        <a className="button" href="#/events">
          <Icon name="calendar" size={16} />
          Explorer les événements
        </a>
      </header>

      <ResourceState resource={resource}>
        <div className="calendar-filters">
          {[
            ["upcoming", "À venir"],
            ["past", "Passés"],
            ["all", "Toutes"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={period === key ? "selected" : ""}
              aria-pressed={period === key}
              onClick={() => {
  setPeriod(key);
  setSelectedDate("");

  if (key === "past") {
    const pastEvents = events
      .filter(({ event }) => getEventDate(event) < todayKey)
      .sort(
        (a, b) =>
          getEventDate(b.event).localeCompare(getEventDate(a.event)),
      );

    if (pastEvents.length) {
      const latestDate = new Date(
        pastEvents[0].event.dateHeureDebut,
      );

      setViewMonth(
        new Date(
          latestDate.getFullYear(),
          latestDate.getMonth(),
          1,
        ),
      );
    }
  } else if (key === "upcoming") {
    const upcomingEvents = events
      .filter(({ event }) => getEventDate(event) >= todayKey)
      .sort(
        (a, b) =>
          getEventDate(a.event).localeCompare(getEventDate(b.event)),
      );

    if (upcomingEvents.length) {
      const nextDate = new Date(
        upcomingEvents[0].event.dateHeureDebut,
      );

      setViewMonth(
        new Date(
          nextDate.getFullYear(),
          nextDate.getMonth(),
          1,
        ),
      );
    }
  } else {
    setViewMonth(
      new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    );
  }
}}
            >
              {label}
            </button>
          ))}
        </div>

        <section className="campus-calendar card">
          <div className="calendar-header">
            <h2>{monthTitle}</h2>

            <div className="calendar-navigation">
              <button
                type="button"
                aria-label="Mois précédent"
                onClick={() => {
                  setSelectedDate("");
                  setViewMonth(
                    (current) =>
                      new Date(
                        current.getFullYear(),
                        current.getMonth() - 1,
                        1,
                      ),
                  );
                }}
              >
                ‹
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewMonth(
                    new Date(
                      new Date().getFullYear(),
                      new Date().getMonth(),
                      1,
                    ),
                  );
                  setSelectedDate(todayKey);
                }}
              >
                Aujourd'hui
              </button>

              <button
                type="button"
                aria-label="Mois suivant"
                onClick={() => {
                  setSelectedDate("");
                  setViewMonth(
                    (current) =>
                      new Date(
                        current.getFullYear(),
                        current.getMonth() + 1,
                        1,
                      ),
                  );
                }}
              >
                ›
              </button>
            </div>
          </div>

          <div className="calendar-grid">
            {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(
              (day) => (
                <div className="calendar-weekday" key={day}>
                  {day}
                </div>
              ),
            )}

            {calendarDays.map(({ date, key, currentMonth }) => {
              const dayEvents = calendarEvents.filter(
                ({ event }) => getEventDate(event) === key,
              );

              const isPast = key < todayKey;

              return (
                <button
                  type="button"
                  key={key}
                  className={[
                    "calendar-day",
                    !currentMonth ? "outside-month" : "",
                    key === todayKey ? "today" : "",
                    selectedDate === key ? "day-selected" : "",
                    dayEvents.length
                      ? isPast
                        ? "has-past-event"
                        : "has-upcoming-event"
                      : "",
                  ].join(" ")}
                  aria-pressed={selectedDate === key}
                  aria-label={`${date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, ${dayEvents.length} événement${dayEvents.length > 1 ? "s" : ""}`}
                  onClick={() => setSelectedDate(selectedDate === key ? "" : key)}
                >
                  <span className="calendar-day-number">
                    {date.getDate()}
                  </span>

                  {dayEvents.slice(0, 2).map(({ event }) => (
                    <span
                      className={`calendar-event ${
                        isPast ? "event-past" : "event-upcoming"
                      }`}
                      key={event.id}
                      title={event.titre}
                    >
                      {event.titre}
                    </span>
                  ))}

                  {dayEvents.length > 2 && (
                    <span className="calendar-more">
                      +{dayEvents.length - 2} autres
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="calendar-legend">
            <span>
              <i className="legend-dot past-dot" />
              Événements passés
            </span>
            <span>
              <i className="legend-dot upcoming-dot" />
              Événements à venir
            </span>
          </div>
        </section>

          <section className="calendar-selected-events" aria-live="polite">
            <h2>
              {selectedDate
                ? `Événements du ${new Date(`${selectedDate}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`
                : `Événements, ${monthTitle}`}
            </h2>

            {selectedEvents.length === 0 ? (
              <div className="empty">
                {selectedDate ? "Aucun événement pour cette journée." : "Aucun événement ce mois-ci."}
              </div>
            ) : (
              <div className="registration-list">
                {selectedEvents.map(({ event }) => (
                  <article className="card registration-card" key={event.id}>
                    <div className="registration-art">
                      <Stub event={event} />
                    </div>

                    <div className="registration-content">
                      <Badge>
                        {getEventDate(event) < todayKey
                          ? "Terminé"
                          : "À venir"}
                      </Badge>

                      <h2>
                        <a href={`#/events/${event.id}`}>
                          {event.titre}
                        </a>
                      </h2>

                      <p className="icon-line">
                        <Icon name="clock" size={16} />
                        {dateTime(
                          event.dateHeureDebut,
                          event.dateHeureDebutCampus,
                        )}
                      </p>

                      <p className="icon-line">
                        <Icon name="pin" size={16} />
                        {event.lieu}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
      </ResourceState>
    </>
  );
}
