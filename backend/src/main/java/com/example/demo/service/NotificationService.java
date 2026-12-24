package com.example.demo.service;

import com.example.demo.data.CampusStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * When an event is published, the LLM reads it and the students' interests, picks the interested students
 * and writes one announcement email sent to all of them. Without the LLM, a keyword match and a template are used.
 */
@Service
public class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    // shortcut: all candidates go in one prompt, fine for a few hundred students; batch the list for a large university.
    private static final int MAX_CANDIDATES = 300;

    private final CampusStore store;
    private final MailService mail;
    private final LlmClient llm;
    private final JsonMapper json;
    private final String appUrl;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    public NotificationService(CampusStore store, MailService mail, LlmClient llm, JsonMapper json,
                               @Value("${campus360.app-url}") String appUrl) {
        this.store = store;
        this.mail = mail;
        this.llm = llm;
        this.json = json;
        this.appUrl = appUrl;
    }

    /** Runs after the publishing transaction commits, off the request thread, so a slow LLM never delays the organizer. */
    public void eventPublished(UUID eventId) {
        Runnable task = () -> {
            try {
                notifyInterestedStudents(eventId);
            } catch (RuntimeException failure) {
                log.error("Interest notifications failed for event {}", eventId, failure);
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { worker.execute(task); }
            });
        } else {
            worker.execute(task);
        }
    }

    public void notifyInterestedStudents(UUID eventId) {
        var event = store.one(EventService.EVENTS + "WHERE e.id = ?", eventId);
        if (!"PUBLIE".equals(event.get("statut")) || !((Instant) event.get("dateHeureFin")).isAfter(Instant.now())) return;
        var students = store.list("""
                SELECT u.email, u.prenom, et.filiere, et.niveau, et.centres_interet
                FROM etudiant et JOIN utilisateur u ON u.id = et.utilisateur_id
                WHERE u.actif AND u.est_verifie AND cardinality(et.centres_interet) > 0
                ORDER BY u.date_creation LIMIT ?
                """, MAX_CANDIDATES);
        if (students.isEmpty()) return;
        String when = EventService.EMAIL_DATE.format(((Instant) event.get("dateHeureDebut")).atZone(EventService.CAMPUS_ZONE));

        Selection selection;
        try {
            selection = askLlm(event, when, students);
            log.info("LLM selected {} of {} students for event {}", selection.students().size(), students.size(), eventId);
        } catch (RuntimeException failure) {
            log.warn("LLM selection unavailable for event {}, using keyword matching: {}", eventId, failure.getMessage());
            selection = keywordSelection(event, when, students);
        }
        String link = appUrl + "/#/events/" + eventId;
        for (var student : selection.students()) {
            mail.enqueue((String) student.get("email"), selection.subject(),
                    "Bonjour " + student.get("prenom") + ",\n\n" + selection.message().trim() + "\n\n"
                    + "Voir l’événement et s’inscrire : " + link + "\n\n"
                    + "Vous recevez ce message car vos centres d’intérêt Campus360 correspondent à cet événement.");
        }
    }

    record Selection(List<Map<String, Object>> students, String subject, String message) {}

    @SuppressWarnings("unchecked")
    Selection askLlm(Map<String, Object> event, String when, List<Map<String, Object>> students) {
        // Only numbers, filière, niveau and interests go to the provider: no names or email addresses.
        var candidates = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < students.size(); i++) {
            var s = students.get(i);
            candidates.add(Map.of("n", i + 1, "filiere", String.valueOf(s.get("filiere")), "niveau", String.valueOf(s.get("niveau")),
                    "interets", s.get("centresInteret")));
        }
        var eventFacts = new LinkedHashMap<String, Object>();
        eventFacts.put("titre", event.get("titre"));
        eventFacts.put("description", event.get("description"));
        eventFacts.put("categorie", event.get("categorie"));
        eventFacts.put("debut", when + " (heure du Maroc)");
        eventFacts.put("lieu", event.get("lieu"));
        eventFacts.put("organisateur", String.valueOf(event.get("organisateur")));

        String system = """
                Tu es le service de notifications de Campus360 (Université Sultan Moulay Slimane).
                On te donne un nouvel événement et la liste des étudiants (numéro, filière, niveau, centres d'intérêt).
                1. Choisis les étudiants réellement intéressés : un centre d'intérêt ou la filière doit avoir un lien clair
                   avec le sujet de l'événement (synonymes et domaines proches acceptés, ex. « programmation » pour un hackathon web).
                   En cas de doute, n'inclus pas l'étudiant.
                2. Rédige UN email d'annonce identique pour tous, en français : un sujet court et accrocheur, puis un message
                   de 3 à 5 phrases chaleureuses qui présente l'événement, sa date, son lieu et pourquoi il vaut le détour.
                   Pas de salutation (« Bonjour » est ajouté automatiquement), pas de signature, pas de lien, n'invente aucun fait.
                Réponds uniquement en JSON : {"etudiants": [numéros], "sujet": "...", "message": "..."}
                """;
        String user = json.writeValueAsString(Map.of("evenement", eventFacts, "etudiants", candidates));
        var answer = llm.chat(List.of(Map.of("role", "system", "content", system), Map.of("role", "user", "content", user)), null, true);
        Map<String, Object> result = json.readValue(String.valueOf(answer.get("content")), Map.class);

        String subject = String.valueOf(result.getOrDefault("sujet", "")).trim();
        String message = String.valueOf(result.getOrDefault("message", "")).trim();
        if (subject.isEmpty() || message.isEmpty()) throw new IllegalStateException("LLM answer without subject or message");
        var chosen = new ArrayList<Map<String, Object>>();
        for (Object number : (List<Object>) result.getOrDefault("etudiants", List.of())) {
            int index = Integer.parseInt(String.valueOf(number).trim()) - 1;
            // Ignore numbers the model made up rather than emailing the wrong person.
            if (index >= 0 && index < students.size() && !chosen.contains(students.get(index))) chosen.add(students.get(index));
        }
        return new Selection(chosen, subject.length() > 150 ? subject.substring(0, 150) : subject, message);
    }

    static Selection keywordSelection(Map<String, Object> event, String when, List<Map<String, Object>> students) {
        String category = String.valueOf(event.get("categorie")).toLowerCase(Locale.ROOT);
        String text = category + " " + String.valueOf(event.get("titre")).toLowerCase(Locale.ROOT);
        var chosen = students.stream().filter(student -> ((List<?>) student.get("centresInteret")).stream()
                .map(interest -> interest.toString().trim().toLowerCase(Locale.ROOT))
                .anyMatch(interest -> interest.length() >= 3 && (text.contains(interest) || interest.contains(category)))).toList();
        return new Selection(chosen, "Nouvel événement pour vous : " + event.get("titre"),
                "Un nouvel événement correspond à vos centres d’intérêt :\n\n" + event.get("titre") + " (" + event.get("categorie") + ")\n"
                + "Début : " + when + " (heure du Maroc)\nLieu : " + event.get("lieu"));
    }
}
