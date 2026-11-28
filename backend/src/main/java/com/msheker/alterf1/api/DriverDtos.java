package com.msheker.alterf1.api;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** JSON shapes of the drivers API (Dilim 7a contract). */
public final class DriverDtos {

    private DriverDtos() {
    }

    public record DriverSummary(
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

    public record DriverCareer(
            int championships,
            int raceStarts,
            int wins,
            int podiums,
            int poles,
            int fastestLaps,
            BigDecimal points) {
    }

    public record ConstructorRef(String id, String name) {
    }

    public record DriverSeason(int year, List<ConstructorRef> constructors) {
    }

    public record SystemChampionships(String system, int count, List<Integer> years) {
    }

    public record DriverDetail(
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
            DriverCareer career,
            List<DriverSeason> seasons,
            List<Integer> realChampionshipYears,
            List<SystemChampionships> championshipsBySystem) {
    }
}
