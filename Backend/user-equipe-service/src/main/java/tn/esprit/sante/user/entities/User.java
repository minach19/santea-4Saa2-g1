
package tn.esprit.sante.user.entities;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.Set;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Entite UNIQUE du User Service.
 * Patient, Medecin, Nutritionniste, Coach, Pharmacien et Admin
 * sont des User avec des roles differents.
 */
@Document(collection = "users")
public class User {

    @Id
    private Long id;

    private String nom;
    private String prenom;

    @Indexed(unique = true)
    private String email;

    private String telephone;
    private LocalDate dateNaissance;

    @Indexed
    private Role role;

    private String specialite;
    private StatutCompte statut;

    // Relation entre un patient et son nutritionniste
    private Long nutritionnisteId;

    // Relation entre un patient et son medecin
    private Long medecinId;

    private LocalDateTime dateCreation;
    private LocalDateTime derniereActivite;

    public User() {
    }

    // GETTERS ET SETTERS

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNom() {
        return nom;
    }

    public void setNom(String nom) {
        this.nom = nom;
    }

    public String getPrenom() {
        return prenom;
    }

    public void setPrenom(String prenom) {
        this.prenom = prenom;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getTelephone() {
        return telephone;
    }

    public void setTelephone(String telephone) {
        this.telephone = telephone;
    }

    public LocalDate getDateNaissance() {
        return dateNaissance;
    }

    public void setDateNaissance(LocalDate dateNaissance) {
        this.dateNaissance = dateNaissance;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public String getSpecialite() {
        return specialite;
    }

    public void setSpecialite(String specialite) {
        this.specialite = specialite;
    }

    public StatutCompte getStatut() {
        return statut;
    }

    public void setStatut(StatutCompte statut) {
        this.statut = statut;
    }

    public Long getNutritionnisteId() {
        return nutritionnisteId;
    }

    public void setNutritionnisteId(Long nutritionnisteId) {
        this.nutritionnisteId = nutritionnisteId;
    }

    public Long getMedecinId() {
        return medecinId;
    }

    public void setMedecinId(Long medecinId) {
        this.medecinId = medecinId;
    }

    public LocalDateTime getDateCreation() {
        return dateCreation;
    }

    public void setDateCreation(LocalDateTime dateCreation) {
        this.dateCreation = dateCreation;
    }

    public LocalDateTime getDerniereActivite() {
        return derniereActivite;
    }

    public void setDerniereActivite(LocalDateTime derniereActivite) {
        this.derniereActivite = derniereActivite;
    }

    /**
     * Calcule les permissions a partir du role.
     * Les permissions ne sont pas stockees dans MongoDB.
     */
    public Set<Permission> getPermissions() {
        return role == null ? Set.of() : role.getPermissions();
    }
}
