package com.example.demo.service;

import com.example.demo.data.CampusStore;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class NotificationServiceTests {
    private final List<Map<String, Object>> students = List.of(
            Map.of("email", "a@usms.ac.ma", "prenom", "A", "filiere", "Informatique", "niveau", "L3", "centresInteret", List.of("programmation")),
            Map.of("email", "b@usms.ac.ma", "prenom", "B", "filiere", "Biologie", "niveau", "L1", "centresInteret", List.of("musique")));
    private final Map<String, Object> event = Map.of("titre", "Hackathon web 24h", "description", "Créer une application.",
            "categorie", "Technologie", "lieu", "FPK", "organisateur", "Club IT");

    @Test
    void llmSelectionKeepsOnlyRealStudentNumbersAndUsesItsEmail() {
        LlmClient llm = mock(LlmClient.class);
        when(llm.chat(any(), isNull(), eq(true))).thenReturn(Map.of("content",
                "{\"etudiants\": [1, 7, 1], \"sujet\": \"Code toute la nuit !\", \"message\": \"Un hackathon pour les passionnés.\"}"));
        var service = new NotificationService(mock(CampusStore.class), mock(MailService.class), llm, JsonMapper.builder().build(), "https://x");

        var selection = service.askLlm(event, "samedi", students);

        assertEquals(List.of(students.getFirst()), selection.students());
        assertEquals("Code toute la nuit !", selection.subject());
    }

    @Test
    void keywordFallbackMatchesInterestsInTitleOrCategory() {
        var selection = NotificationService.keywordSelection(Map.of("titre", "Atelier programmation", "categorie", "Technologie", "lieu", "FPK"),
                "samedi", students);
        assertEquals(List.of(students.getFirst()), selection.students());
    }
}
