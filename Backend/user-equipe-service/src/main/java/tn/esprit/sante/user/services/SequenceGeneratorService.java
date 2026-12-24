package tn.esprit.sante.user.services;

import tn.esprit.sante.user.entities.DatabaseSequence;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoOperations;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** Donne le prochain id numerique : 1, 2, 3... (operation atomique dans MongoDB). */
@Service
public class SequenceGeneratorService {

    public static final String USERS_SEQUENCE = "users_sequence";

    private final MongoOperations mongoOperations;

    public SequenceGeneratorService(MongoOperations mongoOperations) {
        this.mongoOperations = mongoOperations;
    }

    public long prochainId(String nomSequence) {
        DatabaseSequence compteur = mongoOperations.findAndModify(
                Query.query(Criteria.where("_id").is(nomSequence)),
                new Update().inc("seq", 1),
                FindAndModifyOptions.options().returnNew(true).upsert(true),
                DatabaseSequence.class);
        return compteur != null ? compteur.getSeq() : 1;
    }
}
