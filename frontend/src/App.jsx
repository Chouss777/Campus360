import { useEffect, useState } from "react";
import { api } from "./api.js";
import { useLocation } from "./hooks.js";
import { Layout } from "./ui/Layout.jsx";
import { AuthLayout } from "./ui/AuthLayout.jsx";
import { Home } from "./pages/Home.jsx";
import { EventCreation } from "./pages/EventWizard.jsx";
import { OrganizerDashboard } from "./pages/OrganizerDashboard.jsx";
import { Catalogue } from "./pages/Catalogue.jsx";
import { StudentDashboard } from "./pages/StudentDashboard.jsx";
import {
  ClubDetail,
  ClubDirectory,
  EventDetail,
} from "./pages/PublicPages.jsx";
import {
  AuthPage,
  Memberships,
  Planning,
  StudentProfile,
} from "./pages/AccountPages.jsx";
import { ManagedEvents, Members } from "./pages/ManagementPages.jsx";
import {
  AdminClubNew,
  AdminClubPage,
  AdminClubs,
  AdminDashboard,
  UserDelete,
  UserDetail,
  UserEdit,
  UserManage,
  UsersList,
} from "./pages/AdminPages.jsx";
import { ClubDashboard, ClubEditor } from "./pages/ClubManagerPages.jsx";
import { EventEditPage, ManagedEventPage } from "./pages/EventManagePage.jsx";
import "./App.css";
import "./ui/Premium.css";
import "./ui/Workspace.css";
import "./campus/mvp2.css";

const UUID = "([0-9a-f-]{36})";
const ADMIN_USER = new RegExp(`^/admin/users/${UUID}(/edit|/manage|/delete)?$`, "i");
const ADMIN_CLUB = new RegExp(`^/admin/clubs/${UUID}$`, "i");
const MANAGED_EVENT = new RegExp(`^/(manage|admin)/events/${UUID}(/edit)?$`, "i");

export default function App() {
  const location = useLocation();
  const path = location.split("?")[0];
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    let active = true;
    api("/me").then(
      (account) => {
        if (active) setUser(account);
      },
      () => {
        if (active) setUser(null);
      },
    );
    const expire = () => setUser(null);
    window.addEventListener("campus360:session-expired", expire);
    return () => {
      active = false;
      window.removeEventListener("campus360:session-expired", expire);
    };
  }, [path]);

  const student = user?.role === "ETUDIANT";
  const admin = user?.role === "ADMINISTRATEUR";
  const announcer = user?.role === "ANNONCEUR";
  const manager =
    student && user.clubs.some((club) => club.roleDansClub === "RESPONSABLE");
  const organizer = manager || user?.role === "ANNONCEUR";
  const detail = path.match(/^\/(events|clubs)\/([0-9a-f-]{36})$/i);
  const publicPage =
    ["/home", "/", "/events", "/clubs", "/calendar"].includes(path) || detail;
  const adminUser = path.match(ADMIN_USER);
  const adminClub = path.match(ADMIN_CLUB);
  const managedEvent = path.match(MANAGED_EVENT);
  const authMode = ["/login", "/register", "/verify", "/forgot", "/reset"].includes(path)
    ? path.slice(1)
    : null;

  if (authMode || (user === null && !publicPage))
    return (
      <AuthPage
        mode={authMode || "login"}
        onAuthenticated={setUser}
        returnTo={authMode ? undefined : path}
      />
    );

  if (!publicPage && user === undefined)
    return (
      <AuthLayout>
        <p role="status">Chargement du compte…</p>
      </AuthLayout>
    );

  function page() {
    if (path === "/home" || path === "/") return <Home user={user} />;
    if (path === "/events") return <Catalogue key={location} user={user} />;
    if (path === "/clubs") return <ClubDirectory />;
    if (path === "/calendar") return <Planning key={path} />;
    if (detail)
      return detail[1] === "events" ? (
        <EventDetail key={detail[2]} id={detail[2]} user={user} />
      ) : (
        <ClubDetail key={detail[2]} id={detail[2]} user={user} />
      );
    if (user === undefined) return <p role="status">Chargement du compte…</p>;
   // Calendrier: accessible aux étudiants et aux administrateurs
// Calendrier accessible aux étudiants, administrateurs et annonceurs
if (path === "/planning" && (student || admin || announcer))
  return <Planning key={path} />;

// Mes inscriptions: réservé aux étudiants
if (path === "/registrations" && student)
  return <Planning key={path} registrationsOnly />;
    if (path === "/dashboard" && student) return <StudentDashboard user={user} />;
    if (path === "/memberships" && student) return <Memberships />;
    if (path === "/profile" && student)
      return <StudentProfile user={user} onChanged={setUser} />;
    if (path === "/manage" && manager) return <ClubDashboard user={user} />;
    if (path === "/manage" && organizer)
      return <OrganizerDashboard user={user} />;
    if (path === "/manage/club" && manager) return <ClubEditor />;
    if (path === "/manage/events/new" && organizer)
      return <EventCreation user={user} />;
    if (path === "/manage/events" && organizer)
      return <ManagedEvents key={location} user={user} />;
    if (path === "/manage/members" && manager) return <Members user={user} />;
    if (managedEvent && managedEvent[1] === "manage" && organizer)
      return managedEvent[3] ? (
        <EventEditPage key={path} id={managedEvent[2]} user={user} />
      ) : (
        <ManagedEventPage key={path} id={managedEvent[2]} />
      );
    if (managedEvent && managedEvent[1] === "admin" && !managedEvent[3] && admin)
      return <ManagedEventPage key={path} id={managedEvent[2]} admin />;
    if (path === "/admin/events" && admin)
      return <ManagedEvents user={user} admin />;
    if (path === "/admin" && admin) return <AdminDashboard user={user} />;
    if (path === "/admin/clubs" && admin) return <AdminClubs />;
    if (path === "/admin/clubs/new" && admin) return <AdminClubNew />;
    if (adminClub && admin)
      return <AdminClubPage key={adminClub[1]} id={adminClub[1]} />;
    if (path === "/admin/users" && admin)
      return <UsersList key={location} location={location} />;
    if (adminUser && admin) {
      const [, id, view] = adminUser;
      const Page =
        { "/edit": UserEdit, "/manage": UserManage, "/delete": UserDelete }[view] ||
        UserDetail;
      return <Page key={path} id={id} />;
    }
    return (
      <>
        <h1>Page indisponible</h1>
        <p>
          Cette page est introuvable ou votre compte ne dispose pas des droits
          nécessaires.
        </p>
        <a href="#/events">Retour aux événements</a>
      </>
    );
  }

  return (
    <Layout user={user} path={path} onLogout={() => setUser(null)}>
      {page()}
    </Layout>
  );
}
