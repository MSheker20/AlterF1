package com.msheker.alterf1.data;

import java.math.BigDecimal;

/** Row of {@code alterf1.circuits} with layout and location details. */
public record CircuitProfileRow(
        String id,
        String name,
        String fullName,
        String previousNames,
        String type,
        String direction,
        String placeName,
        String countryId,
        String countryAlpha2,
        String countryName,
        BigDecimal length,
        int turns,
        int totalRacesHeld,
        String currentLayoutId) {
}
