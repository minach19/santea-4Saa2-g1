package com.santea.pharmacy;

import com.santea.shared.events.DomainEvent;
import com.santea.shared.events.RabbitEventPublisher;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@RestController
@RequestMapping("/api/v1/pharmacies")
public class PharmacyController {
    private final PharmacyRepository repository;
    private final RabbitEventPublisher events;
    private final UserClient users;

    public PharmacyController(PharmacyRepository repository, RabbitEventPublisher events, UserClient users) {
        this.repository = repository;
        this.events = events;
        this.users = users;
    }

    @PostMapping
    public ResponseEntity<PharmacyResponse> create(@Valid @RequestBody Pharmacy pharmacy) {
        verifier(pharmacy);
        prepare(pharmacy);
        Pharmacy saved = repository.save(pharmacy);
        publish("pharmacy.created.v1", saved.getId());
        return ResponseEntity.created(URI.create("/api/v1/pharmacies/" + saved.getId()))
                .body(PharmacyResponse.of(saved, users.resume(saved.getPharmacienId())));
    }

    @GetMapping
    public List<PharmacyResponse> list() {
        Map<Long, UserSummary> cache = new HashMap<>();
        return repository.findAll().stream()
                .map(pharmacy -> PharmacyResponse.of(pharmacy, resume(pharmacy.getPharmacienId(), cache)))
                .toList();
    }

    @GetMapping("/{id}")
    public PharmacyResponse get(@PathVariable("id") Long id) {
        Pharmacy pharmacy = find(id);
        return PharmacyResponse.of(pharmacy, users.resume(pharmacy.getPharmacienId()));
    }

    @PutMapping("/{id}")
    public PharmacyResponse update(@PathVariable("id") Long id, @Valid @RequestBody Pharmacy pharmacy) {
        Pharmacy existing = find(id);
        verifier(pharmacy);
        prepare(pharmacy);
        pharmacy.setId(id);
        pharmacy.setCreatedAt(existing.getCreatedAt());
        pharmacy.setUpdatedAt(OffsetDateTime.now());
        Pharmacy saved = repository.save(pharmacy);
        publish("pharmacy.updated.v1", id);
        return PharmacyResponse.of(saved, users.resume(saved.getPharmacienId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable("id") Long id) {
        repository.delete(find(id));
        publish("pharmacy.deleted.v1", id);
        return ResponseEntity.noContent().build();
    }

    private Pharmacy find(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Pharmacie " + id + " introuvable"));
    }

    private void verifier(Pharmacy pharmacy) {
        if (pharmacy.getPharmacienId() != null) {
            users.verifierPharmacien(pharmacy.getPharmacienId());
        }
    }

    private UserSummary resume(Long pharmacienId, Map<Long, UserSummary> cache) {
        if (pharmacienId == null) {
            return null;
        }
        return cache.computeIfAbsent(pharmacienId, users::resume);
    }

    private void prepare(Pharmacy pharmacy) {
        OffsetDateTime now = OffsetDateTime.now();
        if (pharmacy.getCreatedAt() == null) {
            pharmacy.setCreatedAt(now);
        }
        pharmacy.setUpdatedAt(now);
    }

    private void publish(String type, Long id) {
        events.publish(DomainEvent.of(type, id.toString(), Map.of("pharmacyId", id)));
    }
}
