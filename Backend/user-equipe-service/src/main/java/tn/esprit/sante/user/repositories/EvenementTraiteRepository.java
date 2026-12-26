package tn.esprit.sante.user.repositories;

import tn.esprit.sante.user.entities.EvenementTraite;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface EvenementTraiteRepository extends MongoRepository<EvenementTraite, String> {
}
