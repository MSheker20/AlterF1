package com.msheker.alterf1.data;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Row of {@code alterf1.drivers} with personal details and career totals. */
public record DriverProfileRow(
        String id,
        String name,
        String firstName,
        String lastName,
        String fullName,
        String abbreviation,
        String permanentNumber,
        LocalDate dateOfBirth,
        LocalDate dateOfDeath,
        String placeOfBirth,
        String nationalityCountryId,
        String nationalityAlpha2,
        String nationalityName,
        int championships,
        int raceStarts,
        int wins,
        int podiums,
        int poles,
        int fastestLaps,
        BigDecimal points,
        int firstYear,
        int lastYear) {
}
