package com.msheker.alterf1.data;

import java.math.BigDecimal;
import java.util.List;

/** One layout row of {@code alterf1.circuit_layouts}: length (km), turns, distinct years used, and race count. */
public record CircuitLayoutRow(
        String id,
        BigDecimal length,
        int turns,
        List<Integer> years,
        int raceCount) {
}
