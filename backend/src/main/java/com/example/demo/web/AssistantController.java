package com.example.demo.web;

import com.example.demo.service.AssistantService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class AssistantController {
    private final AssistantService assistant;
    public AssistantController(AssistantService assistant) { this.assistant = assistant; }

    @PostMapping("/assistant")
    Map<String, Object> reply(@Valid @RequestBody Requests.Assistant input) { return assistant.reply(input.messages()); }
}
