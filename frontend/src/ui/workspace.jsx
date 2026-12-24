import { Icon } from "./Icons.jsx";
import { ROLE_LABELS } from "./workspace.js";

// Shared presentation pieces for the administration and club workspaces.



export function RoleBadge({ role }) {
  return (
    <span className={`role-badge role-${String(role).toLowerCase()}`}>
      {ROLE_LABELS[role] || role}
    </span>
  );
}

export function Initials({ person, size = "md" }) {
  const photo = person.profile?.photoProfil;
  return (
    <span className={`ws-avatar ws-avatar-${size}`} aria-hidden="true">
      {photo ? (
        <img src={photo} alt="" />
      ) : (
        `${person.prenom?.[0] || ""}${person.nom?.[0] || ""}`
      )}
    </span>
  );
}

export function BackLink({ href, children }) {
  return (
    <a className="ws-back" href={href}>
      <Icon name="back" size={16} /> {children}
    </a>
  );
}

export function StatTile({ icon, label, value, detail, href }) {
  const body = (
    <>
      <span className="counter-icon">
        <Icon name={icon} size={24} />
      </span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
        {detail && <small>{detail}</small>}
      </div>
    </>
  );
  return href ? (
    <a className="counter-card ws-stat" href={href}>
      {body}
    </a>
  ) : (
    <div className="counter-card ws-stat">{body}</div>
  );
}

/** Horizontal bars, one hue: the length carries the magnitude, the label names it. */
export function BarList({ rows, label, empty = "Aucune donnée pour le moment." }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  if (rows.length === 0) return <p className="ws-muted">{empty}</p>;
  return (
    <table className="ws-bars">
      <caption className="sr-only">{label}</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} title={`${row.label} : ${row.value}`}>
            <th scope="row">{row.label}</th>
            <td>
              <span className="ws-bar-track">
                <span
                  className="ws-bar-fill"
                  style={{ width: `${(row.value / max) * 100}%` }}
                />
              </span>
            </td>
            <td className="ws-bar-value">{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Meter({ value, max, label }) {
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="ws-meter" title={label}>
      <span className="ws-meter-track">
        <span className="ws-meter-fill" style={{ width: `${ratio * 100}%` }} />
      </span>
      <small>
        {value} / {max}
      </small>
    </span>
  );
}




export function ClubSwitcher({ clubs, value, onChange }) {
  if (clubs.length < 2) return null;
  return (
    <div className="category-tabs ws-club-switcher" aria-label="Club géré">
      {clubs.map((club) => (
        <button
          key={club.id}
          type="button"
          className={value === club.id ? "selected" : ""}
          aria-pressed={value === club.id}
          onClick={() => onChange(club.id)}
        >
          {club.nomClub}
        </button>
      ))}
    </div>
  );
}
