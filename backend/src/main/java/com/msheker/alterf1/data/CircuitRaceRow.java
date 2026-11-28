package com.msheker.alterf1.data;

import java.util.List;

/** One Grand Prix row of {@code alterf1.circuit_races}; winner fields are null if the race has no result yet. */
public record CircuitRaceRow(
        int year,
        int round,
        String grandPrixId,
        String grandPrixName,
        String layoutId,
        String winnerDriverId,
        String winnerDriverName,
        List<CoWinner> coWinners,
        String winnerConstructorId,
        String winnerConstructorName) {

    public record CoWinner(String driverId, String driverName) {
    }
}
