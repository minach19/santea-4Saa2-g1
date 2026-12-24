package tn.esprit.sante.analyse.entities;

import jakarta.persistence.Embeddable;

import java.time.LocalDate;

/** Une analyse dans le bilan : statistiques sur les resultats du patient. variation = null s'il n'y a qu'un resultat. */
@Embeddable
public class LigneBilan {

    private String analyse;
    private String unite;
    private int nombre;
    private double minimum;
    private double maximum;
    private double moyenne;
    private double derniereValeur;
    private LocalDate derniereDate;
    private Double variation;

    protected LigneBilan() { }

    public LigneBilan(String analyse, String unite, int nombre, double minimum, double maximum, double moyenne,
                      double derniereValeur, LocalDate derniereDate, Double variation) {
        this.analyse = analyse;
        this.unite = unite;
        this.nombre = nombre;
        this.minimum = minimum;
        this.maximum = maximum;
        this.moyenne = moyenne;
        this.derniereValeur = derniereValeur;
        this.derniereDate = derniereDate;
        this.variation = variation;
    }

    public String getAnalyse() { return analyse; }
    public String getUnite() { return unite; }
    public int getNombre() { return nombre; }
    public double getMinimum() { return minimum; }
    public double getMaximum() { return maximum; }
    public double getMoyenne() { return moyenne; }
    public double getDerniereValeur() { return derniereValeur; }
    public LocalDate getDerniereDate() { return derniereDate; }
    public Double getVariation() { return variation; }
}
