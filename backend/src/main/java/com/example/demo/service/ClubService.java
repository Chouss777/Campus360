package com.example.demo.service;

import com.example.demo.data.CampusStore;
import com.example.demo.web.ApiException;
import com.example.demo.web.Requests;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional
public class ClubService {
    private final CampusStore store;
    private final AccessService access;
    private final EventService events;
    private final MailService mail;
    private static final String CLUBS = "SELECT c.*, (SELECT count(*) FROM adhesion_club a WHERE a.club_id = c.id AND a.statut = 'ACCEPTE') AS nombre_membres FROM club c ";
    private static final String CLUBS_WITH_FIGURES = """
            SELECT c.*,
                   (SELECT count(*) FROM adhesion_club a WHERE a.club_id = c.id AND a.statut = 'ACCEPTE') AS nombre_membres,
                   (SELECT count(*) FROM adhesion_club a WHERE a.club_id = c.id AND a.statut = 'EN_ATTENTE') AS demandes_en_attente,
                   (SELECT count(*) FROM evenement e WHERE e.club_id = c.id AND e.statut = 'PUBLIE' AND e.date_heure_fin > now()) AS evenements_a_venir,
                   (SELECT count(*) FROM evenement e WHERE e.club_id = c.id) AS evenements_total,
                   (SELECT count(*) FROM inscription i JOIN evenement e ON e.id = i.evenement_id WHERE e.club_id = c.id AND i.statut = 'CONFIRMEE') AS inscriptions_confirmees
            FROM club c
            """;

    public ClubService(CampusStore store, AccessService access, EventService events, MailService mail) {
        this.store = store;
        this.access = access;
        this.events = events;
        this.mail = mail;
    }

    public List<Map<String, Object>> list(boolean admin) {
        if (admin) access.require("ADMINISTRATEUR");
        var clubs = store.list((admin ? CLUBS_WITH_FIGURES : CLUBS + "WHERE c.statut_actif = true ") + "ORDER BY c.nom_club");
        if (admin) {
            var managers = store.list("""
                    SELECT a.club_id, u.id, u.nom, u.prenom, u.email
                    FROM adhesion_club a JOIN utilisateur u ON u.id = a.etudiant_id
                    WHERE a.statut = 'ACCEPTE' AND a.role_dans_club = 'RESPONSABLE'
                    ORDER BY u.nom, u.prenom, u.id
                    """);
            for (var club : clubs) {
                club.put("responsables", managers.stream()
                        .filter(manager -> club.get("id").equals(manager.get("clubId")))
                        .map(manager -> Map.of("id", manager.get("id"), "nom", manager.get("nom"),
                                "prenom", manager.get("prenom"), "email", manager.get("email")))
                        .toList());
            }
        }
        return clubs;
    }

    public Map<String, Object> detail(UUID id) {
        var club = store.one(CLUBS + "WHERE c.id = ? AND c.statut_actif = true", id);
        club.put("evenements", events.catalogue("", null, null, id, false));
        return club;
    }

    public Map<String, Object> save(UUID id, Requests.Club input) {
        access.require("ADMINISTRATEUR");
        AccountService.validateImage(input.logoUrl());
        if (input.logoUrl().startsWith("/api/v1/media/") && !store.exists("SELECT filename FROM uploaded_media WHERE filename = ? AND public_read = true", input.logoUrl().substring("/api/v1/media/".length()))) {
            throw new ApiException(422, "LOGO_INVALID", "Importez le logo avec un compte administrateur.");
        }
        if (id == null) {
            if (input.responsableId() == null) throw new ApiException(422, "RESPONSIBLE_REQUIRED", "Désignez un étudiant responsable.");
            id = UUID.randomUUID();
            store.update("INSERT INTO club(id, nom_club, description, categorie, logo_url, statut_actif, contact, bureau) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    id, input.nomClub().trim(), input.description().trim(), input.categorie().trim(), input.logoUrl(), input.statutActif(), input.contact() == null ? "" : input.contact(), input.bureau() == null ? "" : input.bureau());
        } else {
            store.one("SELECT id FROM club WHERE id = ? FOR UPDATE", id);
            store.update("UPDATE club SET nom_club = ?, description = ?, categorie = ?, logo_url = ?, statut_actif = ?, contact = COALESCE(?, contact), bureau = COALESCE(?, bureau) WHERE id = ?",
                    input.nomClub().trim(), input.description().trim(), input.categorie().trim(), input.logoUrl(), input.statutActif(), input.contact(), input.bureau(), id);
        }
        if (input.responsableId() != null) nominate(id, input.responsableId());
        return store.one(CLUBS + "WHERE c.id = ?", id);
    }

    public void nominate(UUID clubId, UUID studentId) {
        access.require("ADMINISTRATEUR");
        var club = store.one("SELECT id, nom_club FROM club WHERE id = ? FOR UPDATE", clubId);
        var students = store.list("SELECT email, prenom FROM utilisateur WHERE id = ? AND role = 'ETUDIANT' AND est_verifie = true AND actif = true", studentId);
        if (students.isEmpty()) {
            throw new ApiException(422, "STUDENT_REQUIRED", "Choisissez un étudiant vérifié et actif.");
        }
        boolean already = store.exists("SELECT id FROM adhesion_club WHERE club_id = ? AND etudiant_id = ? AND statut = 'ACCEPTE' AND role_dans_club = 'RESPONSABLE'", clubId, studentId);
        store.update("INSERT INTO adhesion_club(etudiant_id, club_id, role_dans_club, statut) VALUES (?, ?, 'RESPONSABLE', 'ACCEPTE') ON CONFLICT (etudiant_id, club_id) DO UPDATE SET role_dans_club = 'RESPONSABLE', statut = 'ACCEPTE'", studentId, clubId);
        if (!already) {
            var student = students.getFirst();
            mail.enqueue((String) student.get("email"), "Campus360 — Vous êtes responsable de " + club.get("nomClub"),
                    "Bonjour " + student.get("prenom") + ",\n\nL’administration Campus360 vous a désigné responsable du club « " + club.get("nomClub") + " ».\n"
                    + "Depuis votre tableau de bord, vous pouvez désormais modifier la fiche du club, gérer les adhésions et publier ses événements.\n\nL’équipe Campus360");
        }
    }

    /** Hands a club over: the new responsible is named first, then the previous one becomes a simple member. */
    public void replaceResponsible(UUID clubId, UUID previousId, UUID nextId) {
        access.require("ADMINISTRATEUR");
        var club = store.one("SELECT id, nom_club FROM club WHERE id = ? FOR UPDATE", clubId);
        if (!isResponsible(clubId, previousId)) throw new ApiException(409, "NOT_RESPONSIBLE", "Ce compte n’est pas responsable de ce club.");
        if (previousId.equals(nextId)) throw new ApiException(422, "SAME_RESPONSIBLE", "Choisissez un autre étudiant comme nouveau responsable.");
        nominate(clubId, nextId);
        demote(club, previousId);
    }

    public void removeResponsible(UUID clubId, UUID studentId) {
        access.require("ADMINISTRATEUR");
        var club = store.one("SELECT id, nom_club FROM club WHERE id = ? FOR UPDATE", clubId);
        if (!isResponsible(clubId, studentId)) throw new ApiException(409, "NOT_RESPONSIBLE", "Ce compte n’est pas responsable de ce club.");
        long total = ((Number) store.one("SELECT count(*) AS total FROM adhesion_club WHERE club_id = ? AND statut = 'ACCEPTE' AND role_dans_club = 'RESPONSABLE'", clubId).get("total")).longValue();
        if (total <= 1) throw new ApiException(409, "LAST_RESPONSIBLE", "Un club doit toujours avoir un responsable. Désignez d’abord son remplaçant.");
        demote(club, studentId);
    }

    private boolean isResponsible(UUID clubId, UUID studentId) {
        return store.exists("SELECT id FROM adhesion_club WHERE club_id = ? AND etudiant_id = ? AND statut = 'ACCEPTE' AND role_dans_club = 'RESPONSABLE'", clubId, studentId);
    }

    private void demote(Map<String, Object> club, UUID studentId) {
        store.update("UPDATE adhesion_club SET role_dans_club = 'MEMBRE' WHERE club_id = ? AND etudiant_id = ?", club.get("id"), studentId);
        store.list("SELECT email, prenom FROM utilisateur WHERE id = ? AND est_verifie = true", studentId).stream().findFirst().ifPresent(student ->
                mail.enqueue((String) student.get("email"), "Campus360 — Changement de responsable pour " + club.get("nomClub"),
                        "Bonjour " + student.get("prenom") + ",\n\nVous n’êtes plus responsable du club « " + club.get("nomClub") + " ». Vous en restez membre.\n\nL’équipe Campus360"));
    }

    public void delete(UUID clubId) {
        access.require("ADMINISTRATEUR");
        store.one("SELECT id FROM club WHERE id = ? FOR UPDATE", clubId);
        if (store.exists("SELECT id FROM evenement WHERE club_id = ? LIMIT 1", clubId)) {
            throw new ApiException(409, "CLUB_HAS_EVENTS", "Ce club possède des événements. Archivez-le pour conserver leur historique.");
        }
        store.update("DELETE FROM adhesion_club WHERE club_id = ?", clubId);
        store.update("DELETE FROM club WHERE id = ?", clubId);
    }

    /** Clubs the signed-in student is responsible for, with the figures of their dashboard. */
    public List<Map<String, Object>> managed() {
        UUID id = access.require("ETUDIANT");
        return store.list(CLUBS_WITH_FIGURES + """
                WHERE EXISTS (SELECT 1 FROM adhesion_club m WHERE m.club_id = c.id AND m.etudiant_id = ?
                              AND m.statut = 'ACCEPTE' AND m.role_dans_club = 'RESPONSABLE')
                ORDER BY c.nom_club
                """, id);
    }

    public Map<String, Object> updateByManager(UUID clubId, Requests.ClubProfile input) {
        access.manager(clubId);
        AccountService.validateImage(input.logoUrl());
        if (input.logoUrl().startsWith("/api/v1/media/") && !store.exists("SELECT filename FROM uploaded_media WHERE filename = ? AND public_read = true", input.logoUrl().substring("/api/v1/media/".length()))) {
            throw new ApiException(422, "LOGO_INVALID", "Importez le logo depuis la fiche du club.");
        }
        store.one("SELECT id FROM club WHERE id = ? FOR UPDATE", clubId);
        store.update("UPDATE club SET description = ?, categorie = ?, logo_url = ?, contact = COALESCE(?, contact), bureau = COALESCE(?, bureau) WHERE id = ?",
                input.description().trim(), input.categorie().trim(), input.logoUrl(), input.contact(), input.bureau(), clubId);
        return store.one(CLUBS_WITH_FIGURES + "WHERE c.id = ?", clubId);
    }

    /** Read-only member list for the administration; decisions stay with the club's responsibles. */
    public List<Map<String, Object>> adminMembers(UUID clubId) {
        access.require("ADMINISTRATEUR");
        return store.list("SELECT a.id, a.etudiant_id, a.role_dans_club, a.statut, a.date_demande, u.nom, u.prenom, u.email FROM adhesion_club a JOIN utilisateur u ON u.id = a.etudiant_id WHERE a.club_id = ? ORDER BY a.role_dans_club DESC, u.nom, u.prenom", clubId);
    }

    public Map<String, Object> join(UUID clubId) {
        UUID id = access.require("ETUDIANT");
        store.one("SELECT id FROM club WHERE id = ? AND statut_actif = true FOR UPDATE", clubId);
        if (store.exists("SELECT id FROM adhesion_club WHERE club_id = ? AND etudiant_id = ? AND statut IN ('EN_ATTENTE', 'ACCEPTE')", clubId, id)) {
            throw new ApiException(409, "MEMBERSHIP_EXISTS", "Une adhésion ou demande existe déjà.");
        }
        store.update("INSERT INTO adhesion_club(etudiant_id, club_id) VALUES (?, ?) ON CONFLICT (etudiant_id, club_id) DO UPDATE SET statut = 'EN_ATTENTE', role_dans_club = 'MEMBRE', date_demande = now()", id, clubId);
        return store.one("SELECT * FROM adhesion_club WHERE club_id = ? AND etudiant_id = ?", clubId, id);
    }

    public List<Map<String, Object>> mine() {
        return store.list("SELECT a.*, c.nom_club, c.statut_actif FROM adhesion_club a JOIN club c ON c.id = a.club_id WHERE a.etudiant_id = ? ORDER BY a.date_demande DESC", access.require("ETUDIANT"));
    }

    public List<Map<String, Object>> members(UUID clubId) {
        access.manager(clubId);
        return store.list("SELECT a.*, u.nom, u.prenom, u.email FROM adhesion_club a JOIN utilisateur u ON u.id = a.etudiant_id WHERE a.club_id = ? ORDER BY a.date_demande DESC", clubId);
    }

    public void decide(UUID clubId, UUID membershipId, String status) {
        access.manager(clubId);
        var membership = store.one("SELECT * FROM adhesion_club WHERE id = ? AND club_id = ? FOR UPDATE", membershipId, clubId);
        if (!"EN_ATTENTE".equals(membership.get("statut"))) throw new ApiException(409, "MEMBERSHIP_NOT_PENDING", "Cette demande a déjà été traitée.");
        store.update("UPDATE adhesion_club SET statut = ? WHERE id = ?", status, membershipId);
    }

    public void remove(UUID clubId, UUID membershipId) {
        access.manager(clubId);
        var membership = store.one("SELECT * FROM adhesion_club WHERE id = ? AND club_id = ? FOR UPDATE", membershipId, clubId);
        if (!"ACCEPTE".equals(membership.get("statut"))) throw new ApiException(409, "MEMBERSHIP_NOT_ACCEPTED", "Ce membre ne possède pas une adhésion acceptée.");
        store.update("DELETE FROM adhesion_club WHERE id = ?", membershipId);
    }
}
