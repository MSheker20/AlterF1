package com.msheker.alterf1.api;

import java.math.BigDecimal;
import java.util.List;

/** JSON shapes of the circuits API (Dilim 7b contract). */
public final class CircuitDtos {

    private CircuitDtos() {
    }

    public record CircuitSummary(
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

    public record CircuitLayout(
            String id,
            BigDecimal length,
            int turns,
            List<Integer> years,
            int raceCount) {
    }

    public record WinnerDriver(String driverId, String driverName) {
    }

    public record WinnerConstructor(String id, String name) {
    }

    public record CircuitRace(
            int year,
            int round,
            String grandPrixId,
            String grandPrixName,
            String layoutId,
            WinnerDriver winner,
            List<WinnerDriver> coWinners,
            WinnerConstructor winnerConstructor) {
    }

    public record TopDriver(String driverId, String driverName, int wins) {
    }

    public record TopConstructor(String id, String name, int wins) {
    }

    public record CircuitDetail(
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
            String currentLayoutId,
            List<CircuitLayout> layouts,
            List<CircuitRace> races,
            List<TopDriver> topDrivers,
            List<TopConstructor> topConstructors) {
    }
}
