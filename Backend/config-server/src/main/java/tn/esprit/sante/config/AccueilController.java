package tn.esprit.sante.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.util.TreeSet;

/** Page d'accueil : liste les services qui ont un fichier dans config-repo, avec un lien vers leur configuration. */
@RestController
public class AccueilController {

    private final String[] dossiers;

    public AccueilController(@Value("${spring.cloud.config.server.native.search-locations}") String[] dossiers) {
        this.dossiers = dossiers;
    }

    @GetMapping(value = "/", produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
    public String accueil() throws IOException {
        StringBuilder lignes = new StringBuilder();
        for (String service : services()) {
            String nom = HtmlUtils.htmlEscape(service);
            lignes.append("<li><a href=\"/").append(nom).append("/default\">").append(nom)
                    .append("</a><small>config-repo/").append(nom).append("</small></li>");
        }
        return PAGE.replace("{services}", lignes.isEmpty() ? "<li>Aucun fichier dans config-repo.</li>" : lignes);
    }

    private TreeSet<String> services() throws IOException {
        PathMatchingResourcePatternResolver lecteur = new PathMatchingResourcePatternResolver();
        TreeSet<String> noms = new TreeSet<>();
        for (String dossier : dossiers) {
            if (!lecteur.getResource(dossier.trim()).exists()) continue;
            for (Resource fichier : lecteur.getResources(dossier.trim() + "*.*")) {
                String nom = fichier.getFilename();
                if (nom != null && nom.matches(".+(?<!-docker)\\.(properties|ya?ml)")) noms.add(nom.substring(0, nom.lastIndexOf('.')));
            }
        }
        return noms;
    }

    private static final String PAGE = """
            <!DOCTYPE html>
            <html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
            <title>SANTÉA · Config Server</title>
            <style>
              body { margin: 0; min-height: 100vh; background: #071a24; color: #e8f4f4; font: 16px/1.5 system-ui, sans-serif; }
              main { max-width: 640px; margin: 0 auto; padding: 64px 20px; }
              h1 { margin: 0 0 8px; font-size: 2rem; }
              p { margin: 0 0 28px; color: #a9c3c9; }
              ul { margin: 0; padding: 0; list-style: none; }
              li { margin-top: 10px; padding: 16px 20px; border: 1px solid #1d4350; border-radius: 14px; background: #0d2733; }
              a { display: block; color: #2dd4bf; font-size: 1.1rem; font-weight: 650; }
              small { color: #a9c3c9; }
            </style></head>
            <body><main><h1>Config Server</h1>
            <p>Configuration centralisée des services SANTÉA, lue dans le dossier local config-repo.</p>
            <ul>{services}</ul></main></body></html>
            """;
}
