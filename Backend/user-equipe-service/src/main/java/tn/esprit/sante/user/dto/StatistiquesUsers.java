package tn.esprit.sante.user.dto;

import tn.esprit.sante.user.entities.Role;
import java.util.Map;

public record StatistiquesUsers(long total, long actifs, long suspendus, Map<Role, Long> parRole) {}
