package com.msheker.alterf1.api;

import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import com.msheker.alterf1.api.StandingsDtos.Champion;
import com.msheker.alterf1.api.StandingsDtos.Highlight;
import com.msheker.alterf1.api.StandingsDtos.HighlightAlternative;
import com.msheker.alterf1.core.DriverStanding;
import com.msheker.alterf1.core.Scenario;
import com.msheker.alterf1.core.ScoringOptions;
import com.msheker.alterf1.core.ScoringSystem;
import com.msheker.alterf1.core.StandingsEngine;
import com.msheker.alterf1.data.SeasonChampion;
import com.msheker.alterf1.data.SeasonResultsRepository;
import com.msheker.alterf1.data.SessionResult;

/**
 * Scores every season under every {@link ScoringSystem} once (default {@link ScoringOptions#HISTORICAL},
 * {@link Scenario#NONE}) and caches both the per-(year, system) champion table and the home-page
 * highlights. Warmed in the background on startup so first requests do not wait.
 */
@Service
public class ChampionshipHistoryCache {

    private static final Logger log = LoggerFactory.getLogger(ChampionshipHistoryCache.class);

    private final SeasonResultsRepository repository;
    private final StandingsEngine engine = new StandingsEngine();
    private volatile Snapshot cached;

    public ChampionshipHistoryCache(SeasonResultsRepository repository) {
        this.repository = repository;
    }

    /** Warm the cache in the background so the first visitor does not wait for the whole history. */
    @EventListener(ApplicationReadyEvent.class)
    void warmUp() {
        Thread.ofVirtual().name("championship-history-warmup").start(() -> {
            try {
                snapshot();
            } catch (RuntimeException e) {
                log.warn("Could not precompute championship history; it will be computed on first request.", e);
            }
        });
    }

    public List<Highlight> highlights() {
        return snapshot().highlights();
    }

    /** Immutable map of year -> (ScoringSystem -> champion driverId). */
    public Map<Integer, Map<ScoringSystem, String>> championsBySeason() {
        return snapshot().championsBySeason();
    }

    /** Seasons (ascending) in which {@code driverId} finishes P1 under {@code system}. */
    public List<Integer> championshipYears(String driverId, ScoringSystem system) {
        Map<ScoringSystem, List<Integer>> bySystem = snapshot().championshipsByDriver().get(driverId);
        if (bySystem == null) {
            return List.of();
        }
        return bySystem.getOrDefault(system, List.of());
    }

    private Snapshot snapshot() {
        Snapshot result = cached;
        if (result == null) {
            synchronized (this) {
                result = cached;
                if (result == null) {
                    long start = System.nanoTime();
                    result = compute();
                    // An empty result means the data was not loaded yet: try again next time.
                    if (!result.championsBySeason().isEmpty()) {
                        cached = result;
                    }
                    log.info("Computed championship history ({} seasons, {} highlights) in {} ms",
                            result.championsBySeason().size(), result.highlights().size(),
                            (System.nanoTime() - start) / 1_000_000);
                }
            }
        }
        return result;
    }

    private Snapshot compute() {
        Map<Integer, Champion> realChampions = new HashMap<>();
        for (SeasonChampion c : repository.findChampions()) {
            realChampions.putIfAbsent(c.year(), new Champion(c.driverId(), c.driverName(), c.points()));
        }

        List<Highlight> highlights = new ArrayList<>();
        Map<Integer, Map<ScoringSystem, String>> championsBySeason = new LinkedHashMap<>();
        Map<String, Map<ScoringSystem, List<Integer>>> mutableByDriver = new HashMap<>();

        for (int year : repository.findSeasons()) {
            List<SessionResult> results = repository.findBySeason(year);
            if (results.isEmpty()) {
                continue;
            }
            Champion realChampion = realChampions.get(year);
            // A season without a decided champion is still running: its leader is no titleholder
            // under any system yet (and the home page needs the real champion anyway).
            if (realChampion == null) {
                continue;
            }
            ScoringSystem realSystem = ScoringSystem.historicalFor(year);
            EnumMap<ScoringSystem, String> yearChampions = new EnumMap<>(ScoringSystem.class);
            List<HighlightAlternative> alternatives = new ArrayList<>();
            String realChampionTeam = null;

            for (ScoringSystem system : ScoringSystem.values()) {
                List<DriverStanding> standings = engine.compute(results, system, ScoringOptions.HISTORICAL,
                        Scenario.NONE);
                if (standings.isEmpty()) {
                    continue;
                }
                Champion champion = StandingsService.champion(standings, realChampion);
                yearChampions.put(system, champion.driverId());
                mutableByDriver
                        .computeIfAbsent(champion.driverId(), id -> new EnumMap<>(ScoringSystem.class))
                        .computeIfAbsent(system, s -> new ArrayList<>())
                        .add(year);

                if (realChampion == null || system == realSystem
                        || champion.driverId().equals(realChampion.driverId())) {
                    continue;
                }
                DriverStanding winner = standings.stream()
                        .filter(s -> s.driverId().equals(champion.driverId())).findFirst().orElseThrow();
                Optional<DriverStanding> real = standings.stream()
                        .filter(s -> s.driverId().equals(realChampion.driverId())).findFirst();
                if (real.isPresent()) {
                    realChampionTeam = real.get().constructorId();
                    alternatives.add(new HighlightAlternative(system.id(), champion, winner.constructorId(),
                            real.get().position(), real.get().points()));
                }
            }

            if (!yearChampions.isEmpty()) {
                championsBySeason.put(year, Collections.unmodifiableMap(yearChampions));
            }
            if (realChampion != null && !alternatives.isEmpty()) {
                highlights.add(new Highlight(year, realSystem.id(), realChampion, realChampionTeam,
                        List.copyOf(alternatives)));
            }
        }

        Map<String, Map<ScoringSystem, List<Integer>>> frozenByDriver = new HashMap<>(mutableByDriver.size());
        mutableByDriver.forEach((driverId, bySystem) -> {
            EnumMap<ScoringSystem, List<Integer>> copy = new EnumMap<>(ScoringSystem.class);
            bySystem.forEach((system, years) -> copy.put(system, List.copyOf(years)));
            frozenByDriver.put(driverId, Collections.unmodifiableMap(copy));
        });

        return new Snapshot(
                List.copyOf(highlights),
                Collections.unmodifiableMap(championsBySeason),
                Collections.unmodifiableMap(frozenByDriver));
    }

    private record Snapshot(
            List<Highlight> highlights,
            Map<Integer, Map<ScoringSystem, String>> championsBySeason,
            Map<String, Map<ScoringSystem, List<Integer>>> championshipsByDriver) {
    }
}
