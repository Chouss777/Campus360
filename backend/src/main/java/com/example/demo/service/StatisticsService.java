package com.example.demo.service;

import com.example.demo.data.CampusStore;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.LinkedHashMap;
import java.util.Map;

/** Administration figures computed from the live database; nothing is estimated or cached. */
@Service
@Transactional(readOnly = true)
public class StatisticsService {
    private final CampusStore store;
    private final AccessService access;

    public StatisticsService(CampusStore store, AccessService access) {
        this.store = store;
        this.access = access;
    }

    public Map<String, Object> overview() {
        access.require("ADMINISTRATEUR");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("utilisateurs", store.one("""
                SELECT count(*) AS total,
                       count(*) FILTER (WHERE role = 'ETUDIANT') AS etudiants,
                       count(*) FILTER (WHERE role = 'ANNONCEUR') AS annonceurs,
                       count(*) FILTER (WHERE role = 'ADMINISTRATEUR') AS administrateurs,
                       count(*) FILTER (WHERE actif) AS actifs,
                       count(*) FILTER (WHERE NOT actif) AS suspendus,
                       count(*) FILTER (WHERE NOT est_verifie) AS non_verifies,
                       count(*) FILTER (WHERE date_creation > now() - interval '30 days') AS nouveaux
                FROM utilisateur
                """));
        result.put("clubs", store.one("""
                SELECT (SELECT count(*) FROM club) AS total,
                       (SELECT count(*) FROM club WHERE statut_actif) AS actifs,
                       (SELECT count(*) FROM adhesion_club WHERE statut = 'ACCEPTE') AS adhesions,
                       (SELECT count(*) FROM adhesion_club WHERE statut = 'EN_ATTENTE') AS demandes_en_attente,
                       (SELECT count(DISTINCT etudiant_id) FROM adhesion_club WHERE statut = 'ACCEPTE' AND role_dans_club = 'RESPONSABLE') AS responsables
                """));
        result.put("evenements", store.one("""
                SELECT count(*) AS total,
                       count(*) FILTER (WHERE statut = 'PUBLIE') AS publies,
                       count(*) FILTER (WHERE statut = 'BROUILLON') AS brouillons,
                       count(*) FILTER (WHERE statut = 'SUSPENDU') AS suspendus,
                       count(*) FILTER (WHERE statut = 'ANNULE') AS annules,
                       count(*) FILTER (WHERE statut = 'PUBLIE' AND date_heure_fin > now()) AS a_venir,
                       count(*) FILTER (WHERE date_heure_fin <= now()) AS passes,
                       count(*) FILTER (WHERE club_id IS NOT NULL) AS par_clubs,
                       count(*) FILTER (WHERE annonceur_id IS NOT NULL) AS par_annonceurs
                FROM evenement
                """));
        result.put("inscriptions", store.one("""
                SELECT (SELECT count(*) FROM inscription WHERE statut = 'CONFIRMEE') AS confirmees,
                       (SELECT count(*) FROM inscription WHERE statut = 'ANNULEE') AS annulees,
                       (SELECT COALESCE(sum(capacite_max), 0) FROM evenement WHERE statut = 'PUBLIE') AS capacite_publiee,
                       (SELECT count(*) FROM inscription i JOIN evenement e ON e.id = i.evenement_id
                        WHERE i.statut = 'CONFIRMEE' AND e.statut = 'PUBLIE') AS confirmees_publiees
                """));
        result.put("parMois", store.list("""
                SELECT to_char(m, 'YYYY-MM') AS mois,
                       (SELECT count(*) FROM inscription i
                        WHERE date_trunc('month', i.date_inscription AT TIME ZONE 'Africa/Casablanca') = m) AS inscriptions,
                       (SELECT count(*) FROM utilisateur u
                        WHERE date_trunc('month', u.date_creation AT TIME ZONE 'Africa/Casablanca') = m) AS comptes,
                       (SELECT count(*) FROM evenement e
                        WHERE date_trunc('month', e.date_heure_debut AT TIME ZONE 'Africa/Casablanca') = m) AS evenements
                FROM generate_series(date_trunc('month', now() AT TIME ZONE 'Africa/Casablanca') - interval '5 months',
                                     date_trunc('month', now() AT TIME ZONE 'Africa/Casablanca'), interval '1 month') AS m
                ORDER BY m
                """));
        result.put("categories", store.list("""
                SELECT categorie, count(*) AS total FROM evenement
                WHERE statut <> 'ANNULE' GROUP BY categorie ORDER BY total DESC, categorie LIMIT 8
                """));
        result.put("topEvenements", store.list("""
                SELECT e.id, e.titre, e.capacite_max, e.date_heure_debut,
                       COALESCE(c.nom_club, a.nom_organisation) AS organisateur,
                       (SELECT count(*) FROM inscription i WHERE i.evenement_id = e.id AND i.statut = 'CONFIRMEE') AS confirmees
                FROM evenement e
                LEFT JOIN club c ON c.id = e.club_id
                LEFT JOIN annonceur a ON a.utilisateur_id = e.annonceur_id
                WHERE e.statut = 'PUBLIE'
                ORDER BY confirmees DESC, e.date_heure_debut DESC LIMIT 5
                """));
        result.put("topClubs", store.list("""
                SELECT c.id, c.nom_club, c.logo_url, c.statut_actif,
                       (SELECT count(*) FROM adhesion_club a WHERE a.club_id = c.id AND a.statut = 'ACCEPTE') AS membres,
                       (SELECT count(*) FROM evenement e WHERE e.club_id = c.id AND e.statut = 'PUBLIE') AS evenements
                FROM club c ORDER BY membres DESC, c.nom_club LIMIT 5
                """));
        return result;
    }
}
