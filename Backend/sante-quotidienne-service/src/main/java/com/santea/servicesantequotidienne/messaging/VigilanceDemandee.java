package com.santea.servicesantequotidienne.messaging;

/** Une saisie du patient vient de changer : son score est a recalculer. */
public record VigilanceDemandee(Long userId) { }
