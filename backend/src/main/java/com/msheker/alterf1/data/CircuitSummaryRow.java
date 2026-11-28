package com.msheker.alterf1.data;

/** Lean row of {@code alterf1.circuits} for the circuits index and search box. */
public record CircuitSummaryRow(
        String id,
        String name,
        String placeName,
        String countryId,
        String countryAlpha2,
        String type,
        int totalRacesHeld,
        int firstYear,
        int lastYear,
        String layoutId) {
}
