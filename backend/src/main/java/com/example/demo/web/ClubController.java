package com.example.demo.web;

import com.example.demo.service.ClubService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class ClubController {
    private final ClubService clubs;
    public ClubController(ClubService clubs) { this.clubs = clubs; }

    @GetMapping("/clubs")
    List<Map<String, Object>> list() { return clubs.list(false); }
    @GetMapping("/clubs/{id}")
    Map<String, Object> detail(@PathVariable UUID id) { return clubs.detail(id); }
    @GetMapping("/admin/clubs")
    List<Map<String, Object>> adminList() { return clubs.list(true); }
    @PostMapping("/admin/clubs")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> create(@Valid @RequestBody Requests.Club input) { return clubs.save(null, input); }
    @PutMapping("/admin/clubs/{id}")
    Map<String, Object> update(@PathVariable UUID id, @Valid @RequestBody Requests.Club input) { return clubs.save(id, input); }
    @PutMapping("/admin/clubs/{id}/responsible")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void nominate(@PathVariable UUID id, @Valid @RequestBody Requests.Responsibility input) {
        if (input.remplaceId() == null) clubs.nominate(id, input.etudiantId());
        else clubs.replaceResponsible(id, input.remplaceId(), input.etudiantId());
    }
    @DeleteMapping("/admin/clubs/{id}/responsible/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeResponsible(@PathVariable UUID id, @PathVariable UUID studentId) { clubs.removeResponsible(id, studentId); }
    @DeleteMapping("/admin/clubs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id) { clubs.delete(id); }
    @GetMapping("/admin/clubs/{id}/memberships")
    List<Map<String, Object>> adminMembers(@PathVariable UUID id) { return clubs.adminMembers(id); }
    @GetMapping("/managed/clubs")
    List<Map<String, Object>> managed() { return clubs.managed(); }
    @PutMapping("/managed/clubs/{id}")
    Map<String, Object> updateManaged(@PathVariable UUID id, @Valid @RequestBody Requests.ClubProfile input) { return clubs.updateByManager(id, input); }
    @PostMapping("/clubs/{id}/memberships")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> join(@PathVariable UUID id) { return clubs.join(id); }
    @GetMapping("/me/memberships")
    List<Map<String, Object>> mine() { return clubs.mine(); }
    @GetMapping("/clubs/{id}/memberships")
    List<Map<String, Object>> members(@PathVariable UUID id) { return clubs.members(id); }
    @PatchMapping("/clubs/{id}/memberships/{membershipId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void decide(@PathVariable UUID id, @PathVariable UUID membershipId, @Valid @RequestBody Requests.Membership input) { clubs.decide(id, membershipId, input.statut()); }
    @DeleteMapping("/clubs/{id}/memberships/{membershipId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable UUID id, @PathVariable UUID membershipId) { clubs.remove(id, membershipId); }
}
