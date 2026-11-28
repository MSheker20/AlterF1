package com.msheker.alterf1.data;

/** Driver win tally at one circuit, aggregated from {@code alterf1.circuit_winners}. */
public record CircuitTopDriverRow(String driverId, String driverName, int wins) {
}
