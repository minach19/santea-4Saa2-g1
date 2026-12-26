package com.santea.servicesantequotidienne.healix;

import java.util.List;

public record HealixSymptomsResponse(int count, List<String> symptoms) {
}
