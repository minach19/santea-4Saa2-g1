package com.santea.shared.security;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.SupplierJwtDecoder;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cles lues a jwk-set-uri alors que l'emetteur du jeton n'est pas joignable (cas de Docker). */
class JwtDecoderTest {
    // Port 1 : rien n'y repond, comme localhost:8180 vu depuis un conteneur.
    private static final String EMETTEUR = "http://localhost:1/realms/santea";

    private static HttpServer serveur;
    private static RSAKey cle;
    private static JwtDecoder decodeur;

    @BeforeAll
    static void demarrer() throws Exception {
        cle = new RSAKeyGenerator(2048).keyID("cle").generate();
        byte[] cles = new JWKSet(cle.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
        serveur = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        serveur.createContext("/certs", echange -> {
            echange.getResponseHeaders().add("Content-Type", "application/json");
            echange.sendResponseHeaders(200, cles.length);
            echange.getResponseBody().write(cles);
            echange.close();
        });
        serveur.start();
        decodeur = decodeur("http://localhost:" + serveur.getAddress().getPort() + "/certs");
    }

    @AfterAll
    static void arreter() {
        serveur.stop(0);
    }

    @Test
    void accepteUnJetonValide() throws Exception {
        assertThat(decodeur.decode(jeton(cle, EMETTEUR, 300)).getSubject()).isEqualTo("admin");
    }

    @Test
    void refuseUnAutreEmetteur() throws Exception {
        String jeton = jeton(cle, "http://autre/realms/santea", 300);
        assertThatThrownBy(() -> decodeur.decode(jeton)).isInstanceOf(JwtException.class).hasMessageContaining("iss");
    }

    @Test
    void refuseUnJetonExpire() throws Exception {
        String jeton = jeton(cle, EMETTEUR, -300);
        assertThatThrownBy(() -> decodeur.decode(jeton)).isInstanceOf(JwtException.class).hasMessageContaining("expired");
    }

    @Test
    void refuseUneAutreSignature() throws Exception {
        String jeton = jeton(new RSAKeyGenerator(2048).keyID("cle").generate(), EMETTEUR, 300);
        assertThatThrownBy(() -> decodeur.decode(jeton)).isInstanceOf(JwtException.class);
    }

    @Test
    void sansJwkSetUriPasseParLEmetteur() {
        assertThat(decodeur("")).isInstanceOf(SupplierJwtDecoder.class);
    }

    private static JwtDecoder decodeur(String jwkSetUri) {
        JwtProperties proprietes = new JwtProperties();
        proprietes.setIssuerUri(EMETTEUR);
        return new CommonSecurityAutoConfiguration().jwtDecoder(proprietes, jwkSetUri);
    }

    private static String jeton(RSAKey signature, String emetteur, long secondes) throws Exception {
        Instant fin = Instant.now().plusSeconds(secondes);
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("cle").build(),
                new JWTClaimsSet.Builder().subject("admin").issuer(emetteur)
                        .issueTime(Date.from(fin.minusSeconds(600))).expirationTime(Date.from(fin)).build());
        jwt.sign(new RSASSASigner(signature));
        return jwt.serialize();
    }
}
