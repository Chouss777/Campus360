package com.example.demo.service;

import com.example.demo.data.CampusStore;
import com.example.demo.web.ApiException;
import com.example.demo.web.Requests;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.nio.charset.StandardCharsets;

@Service
@Transactional
public class AccountService {
    private final CampusStore store;
    private final AccessService access;
    private final PasswordEncoder passwords;
    private final MailService mail;
    private final SecureRandom random = new SecureRandom();

    public AccountService(CampusStore store, AccessService access, PasswordEncoder passwords, MailService mail) {
        this.store = store;
        this.access = access;
        this.passwords = passwords;
        this.mail = mail;
    }

    public Map<String, Object> signup(Requests.Signup input) {
        String email = universityEmail(input.email());
        if (input.motDePasse().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(422, "PASSWORD_TOO_LONG", "Le mot de passe doit contenir au maximum 72 octets UTF-8.");
        }
        var existing = store.list("SELECT id, est_verifie, verification_expires_at FROM utilisateur WHERE email = ? FOR UPDATE", email);
        if (!existing.isEmpty()) {
            var previous = existing.getFirst();
            Instant expires = (Instant) previous.get("verificationExpiresAt");
            boolean abandoned = !Boolean.TRUE.equals(previous.get("estVerifie")) && (expires == null || expires.isBefore(Instant.now()));
            if (!abandoned) throw new ApiException(409, "EMAIL_EXISTS", "Cette adresse est déjà utilisée.");
            // An unverified signup whose code expired never proved mailbox ownership: let it be redone.
            UUID previousId = (UUID) previous.get("id");
            store.update("UPDATE utilisateur SET nom = ?, prenom = ?, mot_de_passe_hash = ? WHERE id = ?",
                    input.nom().trim(), input.prenom().trim(), passwords.encode(input.motDePasse()), previousId);
            store.update("UPDATE etudiant SET cne_apogee = ? WHERE utilisateur_id = ?", input.cneApogee() == null ? "" : input.cneApogee().trim(), previousId);
            issueCode(previousId, email);
            return Map.of("email", email, "estVerifie", false);
        }
        UUID id = UUID.randomUUID();
        store.update("INSERT INTO utilisateur(id, nom, prenom, email, mot_de_passe_hash, role, actif) VALUES (?, ?, ?, ?, ?, 'ETUDIANT', true)",
                id, input.nom().trim(), input.prenom().trim(), email, passwords.encode(input.motDePasse()));
        store.update("INSERT INTO etudiant(utilisateur_id, cne_apogee) VALUES (?, ?)", id, input.cneApogee() == null ? "" : input.cneApogee().trim());
        issueCode(id, email);
        return Map.of("email", email, "estVerifie", false);
    }

    private void issueCode(UUID id, String email) {
        String code = "%06d".formatted(random.nextInt(1000000));
        store.update("UPDATE utilisateur SET code_verification_otp = ?, verification_expires_at = now() + interval '24 hours', verification_sent_at = now(), verification_attempts = 0 WHERE id = ?",
                passwords.encode(code), id);
        mail.enqueue(email, "Campus360 — Vérifiez votre compte", """
                Bonjour,

                Votre code de vérification Campus360 est : %s

                Saisissez ce code sur la page « Vérifier mon adresse » pour activer votre compte et vous connecter.
                Ce code expire dans 24 heures.

                Si vous n'avez pas créé de compte Campus360, ignorez ce message.
                """.formatted(code));
    }

    @Transactional(noRollbackFor=ApiException.class)
    public void verify(Requests.Verification input) {
        var user = store.one("SELECT * FROM utilisateur WHERE email = ? FOR UPDATE", universityEmail(input.email()));
        if (Boolean.TRUE.equals(user.get("estVerifie"))) return;
        Instant expires = (Instant) user.get("verificationExpiresAt");
        if (expires == null || expires.isBefore(Instant.now()) || ((Number) user.get("verificationAttempts")).intValue() >= 5) {
            throw new ApiException(422, "OTP_EXPIRED", "Code expiré. Demandez un nouveau code.");
        }
        if (!passwords.matches(input.code(), (String) user.get("codeVerificationOtp"))) {
            store.update("UPDATE utilisateur SET verification_attempts = verification_attempts + 1 WHERE id = ?", user.get("id"));
            throw new ApiException(422, "OTP_INVALID", "Code de vérification incorrect.");
        }
        store.update("UPDATE utilisateur SET est_verifie = true, code_verification_otp = NULL, verification_expires_at = NULL WHERE id = ?", user.get("id"));
    }

    public void resend(String address) {
        String email = universityEmail(address);
        var users = store.list("SELECT * FROM utilisateur WHERE email = ? FOR UPDATE", email);
        if (users.isEmpty() || Boolean.TRUE.equals(users.getFirst().get("estVerifie"))) return;
        var user = users.getFirst();
        Instant last = (Instant) user.get("verificationSentAt");
        if (last != null && last.plusSeconds(60).isAfter(Instant.now())) {
            throw new ApiException(429, "OTP_RATE_LIMIT", "Attendez une minute avant de demander un nouveau code.");
        }
        issueCode((UUID) user.get("id"), email);
    }

    /** Emails a 6-digit reset code (30 min) to a verified account; silent for unknown addresses so emails cannot be probed. */
    public void forgotPassword(String address) {
        String email = universityEmail(address);
        var users = store.list("SELECT * FROM utilisateur WHERE email = ? FOR UPDATE", email);
        if (users.isEmpty() || !Boolean.TRUE.equals(users.getFirst().get("estVerifie"))) return;
        var user = users.getFirst();
        Instant last = (Instant) user.get("verificationSentAt");
        if (last != null && last.plusSeconds(60).isAfter(Instant.now())) {
            throw new ApiException(429, "OTP_RATE_LIMIT", "Attendez une minute avant de demander un nouveau code.");
        }
        String code = "%06d".formatted(random.nextInt(1000000));
        // Verified accounts no longer use the signup OTP columns, so they hold the reset code.
        store.update("UPDATE utilisateur SET code_verification_otp = ?, verification_expires_at = now() + interval '30 minutes', verification_sent_at = now(), verification_attempts = 0 WHERE id = ?",
                passwords.encode(code), user.get("id"));
        mail.enqueue(email, "Campus360 — Réinitialisation du mot de passe", """
                Bonjour %s,

                Votre code de réinitialisation Campus360 est : %s

                Saisissez-le sur la page « Nouveau mot de passe ». Ce code expire dans 30 minutes.

                Si vous n'avez pas demandé de nouveau mot de passe, ignorez ce message : votre mot de passe actuel reste valable.
                """.formatted(user.get("prenom"), code));
    }

    /** Checks the reset code (5 attempts) and sets the new password; returns the account id so its sessions can be closed. */
    @Transactional(noRollbackFor=ApiException.class)
    public UUID resetPassword(Requests.PasswordReset input) {
        String email = universityEmail(input.email());
        var users = store.list("SELECT * FROM utilisateur WHERE email = ? FOR UPDATE", email);
        var user = users.isEmpty() ? null : users.getFirst();
        Instant expires = user == null ? null : (Instant) user.get("verificationExpiresAt");
        if (user == null || !Boolean.TRUE.equals(user.get("estVerifie")) || user.get("codeVerificationOtp") == null
                || expires == null || expires.isBefore(Instant.now()) || ((Number) user.get("verificationAttempts")).intValue() >= 5) {
            throw new ApiException(422, "OTP_EXPIRED", "Code expiré ou invalide. Demandez un nouveau code.");
        }
        if (!passwords.matches(input.code(), (String) user.get("codeVerificationOtp"))) {
            store.update("UPDATE utilisateur SET verification_attempts = verification_attempts + 1 WHERE id = ?", user.get("id"));
            throw new ApiException(422, "OTP_INVALID", "Code incorrect.");
        }
        store.update("UPDATE utilisateur SET mot_de_passe_hash = ?, code_verification_otp = NULL, verification_expires_at = NULL, verification_attempts = 0 WHERE id = ?",
                passwords.encode(input.motDePasse()), user.get("id"));
        failedLogins.remove(email);
        return (UUID) user.get("id");
    }

    // shortcut: failed logins are counted in memory, so a restart or a second backend instance resets them; move to the database if the app is scaled out.
    private final Map<String, long[]> failedLogins = new java.util.concurrent.ConcurrentHashMap<>();
    private static final int MAX_FAILED_LOGINS = 5;
    private static final long LOGIN_LOCK_MILLIS = 15 * 60 * 1000;

    public Map<String, Object> authenticate(Requests.Login input) {
        String email = universityEmail(input.email());
        long now = System.currentTimeMillis();
        long[] failures = failedLogins.get(email);
        if (failures != null && now - failures[1] > LOGIN_LOCK_MILLIS) {
            failedLogins.remove(email);
            failures = null;
        }
        if (failures != null && failures[0] >= MAX_FAILED_LOGINS) {
            throw new ApiException(429, "LOGIN_RATE_LIMIT", "Trop de tentatives. Réessayez dans 15 minutes.");
        }
        var users = store.list("SELECT * FROM utilisateur WHERE email = ?", email);
        if (users.isEmpty() || !passwords.matches(input.motDePasse(), (String) users.getFirst().get("motDePasseHash"))) {
            failedLogins.compute(email, (key, value) -> value == null ? new long[] {1, now} : new long[] {value[0] + 1, value[1]});
            throw new ApiException(401, "INVALID_CREDENTIALS", "Adresse ou mot de passe incorrect.");
        }
        failedLogins.remove(email);
        var user = users.getFirst();
        if (!Boolean.TRUE.equals(user.get("estVerifie"))) throw new ApiException(403, "EMAIL_UNVERIFIED", "Vérifiez votre adresse e-mail avant de vous connecter.");
        if (!Boolean.TRUE.equals(user.get("actif"))) throw new ApiException(403, "ACCOUNT_SUSPENDED", "Votre compte est suspendu.");
        return user;
    }

    public Map<String, Object> me() {
        var user = access.current();
        UUID id = (UUID) user.get("id");
        user.put("clubs", store.list("SELECT c.id, c.nom_club, c.statut_actif, a.role_dans_club FROM club c JOIN adhesion_club a ON a.club_id = c.id WHERE a.etudiant_id = ? AND a.statut = 'ACCEPTE'", id));
        user.put("profile", store.list("SELECT cne_apogee, filiere, niveau, centres_interet, photo_profil FROM etudiant WHERE utilisateur_id = ?", id).stream().findFirst().orElse(Map.of()));
        user.put("organisation", store.list("SELECT nom_organisation, type_partenaire, contact_tel FROM annonceur WHERE utilisateur_id = ?", id).stream().findFirst().orElse(Map.of()));
        return user;
    }

    public Map<String, Object> updateProfile(Requests.Profile input) {
        UUID id = access.require("ETUDIANT");
        if (input.photoProfil() != null) validateImage(input.photoProfil());
        if (input.photoProfil() != null && input.photoProfil().startsWith("/api/v1/media/")) {
            String filename = input.photoProfil().substring("/api/v1/media/".length());
            if (!store.exists("SELECT filename FROM uploaded_media WHERE filename = ? AND (owner_id = ? OR public_read = true)", filename, id)) {
                throw new ApiException(403, "IMAGE_FORBIDDEN", "Choisissez une image importée par votre compte.");
            }
        }
        store.update("UPDATE etudiant SET filiere = ?, niveau = ?, centres_interet = ?, photo_profil = COALESCE(?, photo_profil) WHERE utilisateur_id = ?",
                input.filiere().trim(), input.niveau().trim(), input.centresInteret().toArray(String[]::new), input.photoProfil(), id);
        return me();
    }

    public List<Map<String, Object>> users(String query, String role, Boolean actif) {
        access.require("ADMINISTRATEUR");
        String pattern = CampusStore.contains(query.toLowerCase(Locale.ROOT));
        var users = store.list("SELECT u.id, u.nom, u.prenom, u.email, u.role, u.actif, u.est_verifie, u.date_creation, a.nom_organisation, a.type_partenaire, a.contact_tel FROM utilisateur u LEFT JOIN annonceur a ON a.utilisateur_id = u.id WHERE lower(u.nom || ' ' || u.prenom || ' ' || u.email) LIKE ? AND (?::text IS NULL OR u.role = ?) AND (?::boolean IS NULL OR u.actif = ?) ORDER BY u.date_creation DESC", pattern, role, role, actif, actif);
        var memberships = store.list("""
                SELECT a.etudiant_id, c.id, c.nom_club, a.role_dans_club, a.statut
                FROM adhesion_club a JOIN club c ON c.id = a.club_id
                WHERE a.statut IN ('ACCEPTE', 'EN_ATTENTE') ORDER BY c.nom_club
                """);
        Map<Object, List<Map<String, Object>>> byUser = new HashMap<>();
        for (var membership : memberships) {
            byUser.computeIfAbsent(membership.remove("etudiantId"), key -> new ArrayList<>()).add(membership);
        }
        users.forEach(user -> user.put("clubs", byUser.getOrDefault(user.get("id"), List.of())));
        return users;
    }

    public Map<String, Object> userDetail(UUID id) {
        UUID adminId = access.require("ADMINISTRATEUR");
        var user = store.one("SELECT id, nom, prenom, email, role, actif, est_verifie, date_creation FROM utilisateur WHERE id = ?", id);
        user.put("profile", store.list("SELECT cne_apogee, filiere, niveau, centres_interet, photo_profil FROM etudiant WHERE utilisateur_id = ?", id).stream().findFirst().orElse(Map.of()));
        user.put("organisation", store.list("SELECT nom_organisation, type_partenaire, contact_tel FROM annonceur WHERE utilisateur_id = ?", id).stream().findFirst().orElse(Map.of()));
        user.put("clubs", store.list("""
                SELECT c.id, c.nom_club, c.statut_actif, c.logo_url, a.id AS adhesion_id, a.role_dans_club, a.statut, a.date_demande
                FROM adhesion_club a JOIN club c ON c.id = a.club_id
                WHERE a.etudiant_id = ? ORDER BY c.nom_club
                """, id));
        user.put("inscriptions", store.list("""
                SELECT i.id, i.statut, i.date_inscription, e.id AS evenement_id, e.titre, e.date_heure_debut, e.date_heure_fin, e.statut AS statut_evenement
                FROM inscription i JOIN evenement e ON e.id = i.evenement_id
                WHERE i.etudiant_id = ? ORDER BY e.date_heure_debut DESC
                """, id));
        user.put("evenementsOrganises", store.list("SELECT id, titre, date_heure_debut, statut FROM evenement WHERE annonceur_id = ? ORDER BY date_heure_debut DESC", id));
        user.put("estMoi", id.equals(adminId));
        return user;
    }

    public void deleteAccount(UUID id) {
        UUID adminId = access.require("ADMINISTRATEUR");
        if (id.equals(adminId)) throw new ApiException(409, "SELF_PROTECTED", "Vous ne pouvez pas supprimer votre propre compte.");
        var user = store.one("SELECT id, email, prenom, est_verifie FROM utilisateur WHERE id = ? FOR UPDATE", id);
        requireNoResponsibility(id, "supprimer ce compte");
        if (store.exists("SELECT id FROM evenement WHERE annonceur_id = ? LIMIT 1", id)) {
            throw new ApiException(409, "ORGANIZER_HAS_EVENTS", "Cet annonceur a déjà publié des événements. Suspendez son accès pour conserver l’historique.");
        }
        if (Boolean.TRUE.equals(user.get("estVerifie"))) {
            mail.enqueue((String) user.get("email"), "Campus360 — Suppression de votre compte",
                    "Bonjour " + user.get("prenom") + ",\n\nVotre compte Campus360 a été supprimé par l’administration universitaire.\nVos inscriptions et adhésions ont été retirées.\n\nPour toute question, contactez l’administration.");
        }
        store.update("DELETE FROM inscription WHERE etudiant_id = ?", id);
        store.update("DELETE FROM adhesion_club WHERE etudiant_id = ?", id);
        store.update("UPDATE uploaded_media SET owner_id = NULL WHERE owner_id = ? AND public_read = true", id);
        store.update("DELETE FROM uploaded_media WHERE owner_id = ?", id);
        store.update("DELETE FROM etudiant WHERE utilisateur_id = ?", id);
        store.update("DELETE FROM annonceur WHERE utilisateur_id = ?", id);
        store.update("DELETE FROM administrateur WHERE utilisateur_id = ?", id);
        store.update("DELETE FROM utilisateur WHERE id = ?", id);
    }

    /** A club must never lose its responsible silently: the admin replaces them first. */
    private void requireNoResponsibility(UUID id, String action) {
        var clubs = store.list("SELECT c.nom_club FROM adhesion_club a JOIN club c ON c.id = a.club_id WHERE a.etudiant_id = ? AND a.statut = 'ACCEPTE' AND a.role_dans_club = 'RESPONSABLE' ORDER BY c.nom_club", id)
                .stream().map(club -> (String) club.get("nomClub")).toList();
        if (!clubs.isEmpty()) {
            throw new ApiException(409, "RESPONSIBLE_ASSIGNED", "Ce compte est responsable de : " + String.join(", ", clubs)
                    + ". Désignez d’abord un nouveau responsable pour " + (clubs.size() > 1 ? "ces clubs" : "ce club") + " avant de " + action + ".");
        }
    }

    public static String roleLabel(String role) {
        return switch (role) {
            case "ADMINISTRATEUR" -> "Administrateur";
            case "ANNONCEUR" -> "Annonceur";
            default -> "Étudiant";
        };
    }

    /** Returns true when the role or access changed, so existing sessions must be expired. */
    public boolean updateAccount(UUID id, Requests.Account input) {
        UUID adminId = access.require("ADMINISTRATEUR");
        var user = store.one("SELECT id, email, prenom, role, actif, est_verifie FROM utilisateur WHERE id = ? FOR UPDATE", id);
        String previousRole = (String) user.get("role");
        String role = input.role() == null ? previousRole : input.role();
        boolean wasActive = Boolean.TRUE.equals(user.get("actif"));
        boolean active = input.actif() == null ? wasActive : input.actif();
        boolean roleChanged = !role.equals(previousRole);
        if (id.equals(adminId) && (roleChanged || !active)) {
            throw new ApiException(409, "SELF_PROTECTED", "Vous ne pouvez pas modifier votre propre rôle ni suspendre votre propre compte.");
        }
        if (roleChanged && "ETUDIANT".equals(previousRole)) requireNoResponsibility(id, "changer son rôle");
        if (input.nom() != null || input.prenom() != null) {
            if ((input.nom() != null && input.nom().isBlank()) || (input.prenom() != null && input.prenom().isBlank())) {
                throw new ApiException(422, "NAME_REQUIRED", "Le nom et le prénom sont obligatoires.");
            }
            store.update("UPDATE utilisateur SET nom = COALESCE(?, nom), prenom = COALESCE(?, prenom) WHERE id = ?",
                    input.nom() == null ? null : input.nom().trim(), input.prenom() == null ? null : input.prenom().trim(), id);
        }
        if (input.cneApogee() != null || input.filiere() != null || input.niveau() != null) {
            store.update("UPDATE etudiant SET cne_apogee = COALESCE(?, cne_apogee), filiere = COALESCE(?, filiere), niveau = COALESCE(?, niveau) WHERE utilisateur_id = ?",
                    trimmed(input.cneApogee()), trimmed(input.filiere()), trimmed(input.niveau()), id);
        }
        if ("ANNONCEUR".equals(role)) {
            var existing = store.list("SELECT nom_organisation, type_partenaire, contact_tel FROM annonceur WHERE utilisateur_id = ?", id).stream().findFirst().orElse(Map.of());
            String name = input.nomOrganisation() == null ? (String) existing.getOrDefault("nomOrganisation", "") : input.nomOrganisation();
            if (name.isBlank()) throw new ApiException(422, "ORGANISATION_REQUIRED", "Indiquez le nom de l’organisme annonceur.");
            store.update("INSERT INTO annonceur(utilisateur_id, nom_organisation, type_partenaire, contact_tel) VALUES (?, ?, ?, ?) ON CONFLICT (utilisateur_id) DO UPDATE SET nom_organisation = EXCLUDED.nom_organisation, type_partenaire = EXCLUDED.type_partenaire, contact_tel = EXCLUDED.contact_tel",
                    id, name.trim(), input.typePartenaire() == null ? existing.getOrDefault("typePartenaire", "") : input.typePartenaire(), input.contactTel() == null ? existing.getOrDefault("contactTel", "") : input.contactTel());
        }
        if ("ETUDIANT".equals(role)) store.update("INSERT INTO etudiant(utilisateur_id) VALUES (?) ON CONFLICT DO NOTHING", id);
        if ("ADMINISTRATEUR".equals(role)) store.update("INSERT INTO administrateur(utilisateur_id) VALUES (?) ON CONFLICT DO NOTHING", id);
        store.update("UPDATE utilisateur SET role = ?, actif = ? WHERE id = ?", role, active, id);
        boolean accessChanged = roleChanged || active != wasActive;
        if (!Boolean.TRUE.equals(user.get("estVerifie"))) return accessChanged;
        String email = (String) user.get("email");
        String greeting = "Bonjour " + user.get("prenom") + ",\n\n";
        if (roleChanged) {
            mail.enqueue(email, "Campus360 — Nouveau rôle attribué", greeting
                    + "L’administration Campus360 vous a attribué le rôle « " + roleLabel(role) + " » (auparavant « " + roleLabel(previousRole) + " »).\n"
                    + "Reconnectez-vous pour accéder à votre nouvel espace.\n\nL’équipe Campus360");
        }
        if (active != wasActive) {
            mail.enqueue(email, active ? "Campus360 — Accès rétabli" : "Campus360 — Accès suspendu", greeting
                    + (active ? "Votre accès à Campus360 a été rétabli. Vous pouvez de nouveau vous connecter."
                              : "Votre accès à Campus360 a été suspendu par l’administration universitaire.")
                    + "\n\nL’équipe Campus360");
        }
        return accessChanged;
    }

    private static String trimmed(String value) { return value == null ? null : value.trim(); }

    public static String universityEmail(String address) {
        String email = address.trim().toLowerCase(Locale.ROOT);
        if (!email.matches("[^@\\s]+@usms\\.ac\\.ma")) throw new ApiException(422, "UNIVERSITY_EMAIL_REQUIRED", "Utilisez votre adresse universitaire @usms.ac.ma.");
        return email;
    }

    public static void validateImage(String image) {
        if (!image.isEmpty() && !image.matches("(?s)(https?://[^\\s]+|/api/v1/media/[a-f0-9-]{36}\\.(png|jpg)|data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)")) {
            throw new ApiException(422, "IMAGE_INVALID", "Utilisez une image PNG, JPEG ou WebP, ou une URL HTTP(S).");
        }
    }

}
