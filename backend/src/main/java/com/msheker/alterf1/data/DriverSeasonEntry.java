package com.msheker.alterf1.data;

/** One (year, constructor) entry of a driver from {@code alterf1.driver_seasons}. */
public record DriverSeasonEntry(int year, String constructorId, String constructorName) {
}
