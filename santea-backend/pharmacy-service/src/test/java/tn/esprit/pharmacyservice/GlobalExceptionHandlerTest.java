package tn.esprit.pharmacyservice;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import tn.esprit.pharmacyservice.exception.GlobalExceptionHandler;
import tn.esprit.pharmacyservice.exception.ServiceUnavailableException;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void doublonMongoDonne409() {
        assertEquals(409, handler.duplicate(new DuplicateKeyException("E11000")).getStatusCode().value());
    }

    @Test
    void userServiceIndisponibleDonne503() {
        assertEquals(503, handler.unavailable(new ServiceUnavailableException("down")).getStatusCode().value());
    }
}
