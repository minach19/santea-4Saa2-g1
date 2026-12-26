package org.example.coaching.service;

import org.example.coaching.client.UserClient;
import org.example.coaching.dto.UtilisateurConnecte;
import org.example.coaching.exception.UserServiceIndisponibleException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class MesProgrammesServiceTest {

    private final UserClient users = mock(UserClient.class);
    private final ProgrammeService programmes = mock(ProgrammeService.class);
    private final MesProgrammesService service = new MesProgrammesService(users, programmes);

    @Test
    void utiliseLIdentifiantDuJeton() {
        when(users.moi("Bearer abc")).thenReturn(new UtilisateurConnecte(13L));
        service.lister("abc");
        verify(programmes).detailsDuPatient(13L);
    }

    @Test
    void refuseSansIdentifiant() {
        when(users.moi("Bearer abc")).thenReturn(new UtilisateurConnecte(null));
        assertThatThrownBy(() -> service.lister("abc")).isInstanceOf(UserServiceIndisponibleException.class);
        verifyNoInteractions(programmes);
    }
}
