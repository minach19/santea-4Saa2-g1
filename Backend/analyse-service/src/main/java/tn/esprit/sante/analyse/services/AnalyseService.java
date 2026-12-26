package tn.esprit.sante.analyse.services;

import org.springframework.stereotype.Service;
import tn.esprit.sante.analyse.dto.AnalyseRequest;
import tn.esprit.sante.analyse.entities.Analyse;
import tn.esprit.sante.analyse.exceptions.ConflictException;
import tn.esprit.sante.analyse.exceptions.ResourceNotFoundException;
import tn.esprit.sante.analyse.repositories.AnalyseRepository;
import tn.esprit.sante.analyse.repositories.ResultatAnalyseRepository;

import java.util.List;

@Service
public class AnalyseService {

    private final AnalyseRepository analyseRepository;
    private final ResultatAnalyseRepository resultatRepository;

    public AnalyseService(AnalyseRepository analyseRepository, ResultatAnalyseRepository resultatRepository) {
        this.analyseRepository = analyseRepository;
        this.resultatRepository = resultatRepository;
    }

    public List<Analyse> lister() {
        return analyseRepository.findAll();
    }

    public Analyse parId(Long id) {
        return analyseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Analyse " + id + " introuvable"));
    }

    public Analyse creer(AnalyseRequest req) {
        Analyse a = new Analyse();
        appliquer(a, req);
        return analyseRepository.save(a);
    }

    public Analyse modifier(Long id, AnalyseRequest req) {
        Analyse a = parId(id);
        appliquer(a, req);
        return analyseRepository.save(a);
    }

    public void supprimer(Long id) {
        Analyse a = parId(id);
        if (resultatRepository.existsByAnalyseId(id)) {
            throw new ConflictException("Impossible de supprimer l'analyse " + id + " : elle a des resultats");
        }
        analyseRepository.delete(a);
    }

    private void appliquer(Analyse a, AnalyseRequest req) {
        a.setNom(req.nom());
        a.setDescription(req.description());
        a.setUnite(req.unite());
    }
}
