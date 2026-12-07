package tn.esprit.sante.user.services;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tn.esprit.sante.user.clients.AppointmentClient;
import tn.esprit.sante.user.dto.NutritionnisteOption;
import tn.esprit.sante.user.entities.Role;
import tn.esprit.sante.user.entities.StatutCompte;
import tn.esprit.sante.user.entities.User;
import tn.esprit.sante.user.messaging.UserEventPublisher;
import tn.esprit.sante.user.repositories.UserRepository;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private SequenceGeneratorService sequenceGenerator;

    @Mock
    private UserEventPublisher publisher;

    @Mock
    private AppointmentClient appointmentClient;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(
                userRepository,
                sequenceGenerator,
                publisher,
                appointmentClient
        );
    }

    @Test
    void returnsOnlyNameAndIdForActiveNutritionists() {
        User nutritionist = new User();
        nutritionist.setId(42L);
        nutritionist.setNom("Ben Salem");
        nutritionist.setPrenom("Nadia");
        nutritionist.setRole(Role.NUTRITIONNISTE);
        nutritionist.setStatut(StatutCompte.ACTIF);

        when(userRepository.findByRoleAndStatutOrderByNomAscPrenomAsc(
                Role.NUTRITIONNISTE,
                StatutCompte.ACTIF
        )).thenReturn(List.of(nutritionist));

        assertEquals(
                List.of(new NutritionnisteOption(42L, "Ben Salem", "Nadia")),
                userService.nutritionnistesActifs()
        );
        verify(userRepository).findByRoleAndStatutOrderByNomAscPrenomAsc(
                Role.NUTRITIONNISTE,
                StatutCompte.ACTIF
        );
    }
}
