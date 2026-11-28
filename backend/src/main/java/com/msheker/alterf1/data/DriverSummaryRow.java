package com.msheker.alterf1.data;

/** Lean row of {@code alterf1.drivers} for the drivers index and search box. */
public record DriverSummaryRow(
        String id,
        String name,
        String lastName,
        String abbreviation,
        String nationalityCountryId,
        String nationalityAlpha2,
        int firstYear,
        int lastYear,
        int championships) {
}
