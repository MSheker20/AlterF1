package com.msheker.alterf1.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.msheker.alterf1.core.ScoringSystem;
import com.msheker.alterf1.data.SeasonChampion;
import com.msheker.alterf1.data.SeasonResultsRepository;
import com.msheker.alterf1.data.SessionResult;
import com.msheker.alterf1.data.SessionResult.Session;

class ChampionshipHistoryCacheTest {

    private final SeasonResultsRepository repository = mock(SeasonResultsRepository.class);
    private final ChampionshipHistoryCache cache = new ChampionshipHistoryCache(repository);

    @Test
    void computesOnceAndSharesResultsBetweenChampionsAndHighlights() {
        when(repository.findSeasons()).thenReturn(List.of(2023));
        when(repository.findChampions()).thenReturn(List.of(
                new SeasonChampion(2023, "alpha", "Alpha", new BigDecimal("25.00"))));
        when(repository.findBySeason(2023)).thenReturn(List.of(
                raceResult(2023, 1, 1, "alpha", "Alpha", "team-a", "Team A", "25.00"),
                raceResult(2023, 1, 2, "beta", "Beta", "team-b", "Team B", "18.00")));

        assertThat(cache.championshipYears("alpha", ScoringSystem.S2010)).containsExactly(2023);
        assertThat(cache.championshipYears("alpha", ScoringSystem.S1950)).containsExactly(2023);
        assertThat(cache.championshipYears("beta", ScoringSystem.S2010)).isEmpty();
        assertThat(cache.championsBySeason().get(2023)).containsEntry(ScoringSystem.S2010, "alpha");
        assertThat(cache.highlights()).isEmpty();

        // Both HighlightsService and DriverService lookups reuse the single cached computation.
        verify(repository, times(1)).findSeasons();
        verify(repository, times(1)).findBySeason(2023);
    }

    @Test
    void retriesWhenInitialDataWasEmpty() {
        when(repository.findSeasons()).thenReturn(List.of()).thenReturn(List.of(2023));
        when(repository.findChampions()).thenReturn(List.of(
                new SeasonChampion(2023, "alpha", "Alpha", new BigDecimal("25.00"))));
        when(repository.findBySeason(2023)).thenReturn(List.of(
                raceResult(2023, 1, 1, "alpha", "Alpha", "team-a", "Team A", "25.00")));

        assertThat(cache.championsBySeason()).isEmpty();
        assertThat(cache.championshipYears("alpha", ScoringSystem.S2010)).containsExactly(2023);
        verify(repository, times(2)).findSeasons();
    }

    @Test
    void seasonWithoutDecidedChampionGivesNoTitles() {
        // 2024 is decided, 2025 is still running: its current leader is not a champion under any system.
        when(repository.findSeasons()).thenReturn(List.of(2024, 2025));
        when(repository.findChampions()).thenReturn(List.of(
                new SeasonChampion(2024, "alpha", "Alpha", new BigDecimal("25.00"))));
        when(repository.findBySeason(2024)).thenReturn(List.of(
                raceResult(2024, 1, 1, "alpha", "Alpha", "team-a", "Team A", "25.00")));
        when(repository.findBySeason(2025)).thenReturn(List.of(
                raceResult(2025, 1, 1, "beta", "Beta", "team-b", "Team B", "25.00")));

        assertThat(cache.championsBySeason()).containsOnlyKeys(2024);
        for (ScoringSystem system : ScoringSystem.values()) {
            assertThat(cache.championshipYears("beta", system)).isEmpty();
        }
    }

    private static SessionResult raceResult(int year, int round, int position, String driverId, String driverName,
            String constructorId, String constructorName, String actualPoints) {
        return new SessionResult(
                year, round, year * 100 + round, "gp-" + round, "circuit-" + round, "circuit-" + round + "-1",
                LocalDate.of(year, 3, round), false, Session.RACE,
                position, position, String.valueOf(position),
                driverId, driverName, driverId.substring(0, 3).toUpperCase(),
                constructorId, "eng", false, false, 50, 50, 50,
                new BigDecimal(actualPoints), "GP1", constructorName, "Engine");
    }
}
