package tn.esprit.sante.user.exceptions;

/** 503 : un autre microservice appele par OpenFeign ne repond pas. */
public class ServiceIndisponibleException extends RuntimeException {
    public ServiceIndisponibleException(String message) { super(message); }
}
