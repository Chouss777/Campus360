package com.example.demo.service;

import com.example.demo.web.ApiException;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Campus chatbot: an LLM (Groq, OpenAI-compatible API) answering only from the platform's data through read-only tools. */
@Service
public class AssistantService {
    private static final int DAILY_LIMIT = 40;
    private static final int MAX_TOOL_ROUNDS = 4;

    private static final List<Map<String, Object>> TOOLS = List.of(
            tool("rechercher_evenements", "Cherche les événements publiés à venir ou récents du campus.",
                    Map.of("texte", Map.of("type", List.of("string", "null"), "description", "Mot-clé dans le titre ou la description (facultatif)"),
                            "categorie", Map.of("type", List.of("string", "null"), "description", "Catégorie exacte (facultatif)"))),
            tool("lister_clubs", "Liste les clubs actifs avec leur catégorie et description.", Map.of()),
            tool("mes_inscriptions", "Liste les inscriptions de l'utilisateur connecté (étudiants seulement).", Map.of()));

    private final AccessService access;
    private final EventService events;
    private final ClubService clubs;
    private final AccountService accounts;
    private final JsonMapper json;
    private final LlmClient llm;
    // shortcut: daily quota kept in memory (reset on restart), fine for a small demo; move to the database for real traffic.
    private final Map<String, Integer> usage = new ConcurrentHashMap<>();

    public AssistantService(AccessService access, EventService events, ClubService clubs, AccountService accounts,
                            JsonMapper json, LlmClient llm) {
        this.access = access;
        this.events = events;
        this.clubs = clubs;
        this.accounts = accounts;
        this.json = json;
        this.llm = llm;
    }

    public Map<String, Object> reply(List<Map<String, String>> conversation) {
        var user = access.current();
        if (!llm.enabled()) throw new ApiException(503, "ASSISTANT_DISABLED", "L’assistant n’est pas configuré.");
        String key = user.get("id") + ":" + LocalDate.now(ZoneId.of("Africa/Casablanca"));
        if (usage.merge(key, 1, Integer::sum) > DAILY_LIMIT) {
            throw new ApiException(429, "ASSISTANT_LIMIT", "Limite quotidienne de l’assistant atteinte. Revenez demain.");
        }

        List<Object> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt(user)));
        // Only user/assistant text from the browser: a client cannot inject system or tool messages.
        for (var message : conversation.subList(Math.max(0, conversation.size() - 12), conversation.size())) {
            String role = "assistant".equals(message.get("role")) ? "assistant" : "user";
            String content = String.valueOf(message.getOrDefault("content", ""));
            messages.add(Map.of("role", role, "content", content.length() > 2000 ? content.substring(0, 2000) : content));
        }

        for (int round = 0; round <= MAX_TOOL_ROUNDS; round++) {
            Map<String, Object> answer = llm.chat(messages, round < MAX_TOOL_ROUNDS ? TOOLS : null, false);
            @SuppressWarnings("unchecked")
            var calls = (List<Map<String, Object>>) answer.get("tool_calls");
            if (calls == null || calls.isEmpty()) {
                return Map.of("reponse", String.valueOf(answer.getOrDefault("content", "")).trim());
            }
            messages.add(answer);
            for (var call : calls) {
                @SuppressWarnings("unchecked")
                var function = (Map<String, Object>) call.get("function");
                messages.add(Map.of("role", "tool", "tool_call_id", call.get("id"),
                        "content", json.writeValueAsString(runTool((String) function.get("name"), (String) function.get("arguments")))));
            }
        }
        throw new ApiException(502, "ASSISTANT_UNAVAILABLE", "L’assistant n’a pas pu répondre. Réessayez.");
    }

    Object runTool(String name, String arguments) {
        try {
            Map<?, ?> args = arguments == null || arguments.isBlank() ? Map.of() : json.readValue(arguments, Map.class);
            return switch (name) {
                case "rechercher_evenements" -> events.catalogue(text(args.get("texte")), blankToNull(args.get("categorie")), null, null, false)
                        .stream().limit(15).map(e -> Map.of(
                                "lien", "#/events/" + e.get("id"), "titre", e.get("titre"), "categorie", e.get("categorie"),
                                "debut", e.get("dateHeureDebutCampus"), "lieu", e.get("lieu"),
                                "organisateur", String.valueOf(e.get("organisateur")),
                                "placesRestantes", e.get("placesRestantes"), "termine", e.get("passe"))).toList();
                case "lister_clubs" -> clubs.list(false).stream().map(c -> Map.of(
                        "lien", "#/clubs/" + c.get("id"), "nom", c.get("nomClub"), "categorie", c.get("categorie"),
                        "description", shorten(c.get("description")))).toList();
                case "mes_inscriptions" -> events.planning().stream().filter(r -> r.get("evenement") != null).map(r -> {
                    var e = (Map<?, ?>) r.get("evenement");
                    return Map.of("titre", e.get("titre"), "debut", e.get("dateHeureDebutCampus"), "lieu", e.get("lieu"),
                            "statut", r.get("statut"), "lien", "#/events/" + e.get("id"));
                }).toList();
                default -> Map.of("erreur", "Outil inconnu.");
            };
        } catch (ApiException exception) {
            return Map.of("erreur", exception.getMessage());
        } catch (RuntimeException exception) {
            return Map.of("erreur", "Paramètres invalides.");
        }
    }

    private String systemPrompt(Map<String, Object> user) {
        String interests = "";
        if ("ETUDIANT".equals(user.get("role"))) {
            var profile = (Map<?, ?>) accounts.me().get("profile");
            if (profile != null) interests = "Filière : " + profile.get("filiere") + ", niveau : " + profile.get("niveau")
                    + ", centres d'intérêt : " + profile.get("centresInteret") + ".";
        }
        return """
                Tu es l'assistant de Campus360, la plateforme des événements et clubs de l'Université Sultan Moulay Slimane (USMS).
                Date du jour (heure du Maroc) : %s.
                Utilisateur : %s %s, rôle %s. %s
                Règles :
                - Réponds dans la langue de l'utilisateur (darija marocaine en lettres latines, français ou anglais), en 8 lignes maximum.
                - Pas de tableaux ni de titres : du texte simple et des listes à tirets (une ligne par événement ou club).
                - Pour toute information sur les événements, clubs ou inscriptions, utilise les outils ; n'invente jamais un événement, une date ou un lieu.
                - Quand tu cites un événement ou un club, ajoute son lien Markdown, par exemple [Titre](#/events/...).
                - Tu ne peux pas inscrire l'utilisateur ni modifier des données : indique-lui le bouton à utiliser sur la page.
                - Pour recommander, compare la filière et les centres d'intérêt de l'utilisateur aux catégories des événements à venir.
                - Hors du campus et de la plateforme, réponds poliment que tu ne traites que Campus360.
                """.formatted(LocalDate.now(ZoneId.of("Africa/Casablanca")), user.get("prenom"), user.get("nom"), user.get("role"), interests);
    }

    private static Map<String, Object> tool(String name, String description, Map<String, Object> properties) {
        return Map.of("type", "function", "function", Map.of("name", name, "description", description,
                "parameters", Map.of("type", "object", "properties", properties)));
    }

    private static String text(Object value) { return value == null ? "" : value.toString(); }

    private static String blankToNull(Object value) { return value == null || value.toString().isBlank() ? null : value.toString(); }

    private static String shorten(Object value) {
        String text = text(value);
        return text.length() > 200 ? text.substring(0, 200) + "…" : text;
    }

}
