package com.example.demo.service;

import com.example.demo.web.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** One chat-completion call to the configured LLM (Groq by default, any OpenAI-compatible API). */
@Component
public class LlmClient {
    private static final Logger log = LoggerFactory.getLogger(LlmClient.class);

    private final RestClient http;
    private final String apiKey;
    private final String url;
    private final String model;

    public LlmClient(@Value("${campus360.assistant.api-key}") String apiKey,
                     @Value("${campus360.assistant.url}") String url,
                     @Value("${campus360.assistant.model}") String model) {
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        factory.setReadTimeout(Duration.ofSeconds(60));
        this.http = RestClient.builder().requestFactory(factory).build();
        this.apiKey = apiKey;
        this.url = url;
        this.model = model;
    }

    public boolean enabled() { return !apiKey.isBlank(); }

    /** Returns the assistant message (content and/or tool_calls). tools may be null; json forces a JSON object answer. */
    @SuppressWarnings("unchecked")
    public Map<String, Object> chat(List<Object> messages, List<Map<String, Object>> tools, boolean json) {
        if (!enabled()) throw new ApiException(503, "ASSISTANT_DISABLED", "L’assistant n’est pas configuré.");
        var body = new LinkedHashMap<String, Object>();
        body.put("model", model);
        body.put("messages", messages);
        body.put("temperature", 0.3);
        body.put("max_tokens", 1200);
        if (tools != null) body.put("tools", tools);
        if (json) body.put("response_format", Map.of("type", "json_object"));
        try {
            Map<String, Object> response = http.post().uri(url)
                    .headers(headers -> headers.setBearerAuth(apiKey))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            var choice = ((List<Map<String, Object>>) response.get("choices")).getFirst();
            var message = new LinkedHashMap<>((Map<String, Object>) choice.get("message"));
            message.remove("reasoning");
            return message;
        } catch (RuntimeException exception) {
            log.warn("LLM provider call failed: {}", exception.getMessage());
            throw new ApiException(502, "ASSISTANT_UNAVAILABLE", "L’assistant est momentanément indisponible. Réessayez.");
        }
    }
}
