
package com.santea.appointment.dto;

public class UserVerificationResponse {

    private Long id;
    private boolean existe;
    private boolean actif;
    private String role;
    private boolean roleValide;

    public UserVerificationResponse() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public boolean isExiste() {
        return existe;
    }

    public void setExiste(boolean existe) {
        this.existe = existe;
    }

    public boolean isActif() {
        return actif;
    }

    public void setActif(boolean actif) {
        this.actif = actif;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public boolean isRoleValide() {
        return roleValide;
    }

    public void setRoleValide(boolean roleValide) {
        this.roleValide = roleValide;
    }
}
