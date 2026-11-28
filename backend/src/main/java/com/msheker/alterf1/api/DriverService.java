package com.msheker.alterf1.api;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;

import com.msheker.alterf1.api.DriverDtos.ConstructorRef;
import com.msheker.alterf1.api.DriverDtos.DriverCareer;
import com.msheker.alterf1.api.DriverDtos.DriverDetail;
import com.msheker.alterf1.api.DriverDtos.DriverSeason;
import com.msheker.alterf1.api.DriverDtos.DriverSummary;
import com.msheker.alterf1.api.DriverDtos.SystemChampionships;
import com.msheker.alterf1.core.ScoringSystem;
import com.msheker.alterf1.data.DriverProfileRow;
import com.msheker.alterf1.data.DriverRepository;
import com.msheker.alterf1.data.DriverSeasonEntry;

/** Driver index and profile assembly, including cached championships across every scoring system. */
@Service
public class DriverService {

    private final DriverRepository repository;
    private final ChampionshipHistoryCache history;

    public DriverService(DriverRepository repository, ChampionshipHistoryCache history) {
        this.repository = repository;
        this.history = history;
    }

    public List<DriverSummary> drivers() {
        return repository.findAll().stream()
                .map(row -> new DriverSummary(
                        row.id(),
                        row.name(),
                        row.lastName(),
                        row.abbreviation(),
                        row.nationalityCountryId(),
                        row.nationalityAlpha2(),
                        row.firstYear(),
                        row.lastYear(),
                        row.championships()))
                .toList();
    }

    public DriverDetail driver(String id) {
        DriverProfileRow profile = repository.findById(id)
                .orElseThrow(() -> new DriverNotFoundException(id));

        List<DriverSeason> seasons = groupSeasons(repository.findSeasons(id));
        List<Integer> realChampionshipYears = repository.findRealChampionshipYears(id);
        List<SystemChampionships> championshipsBySystem = Arrays.stream(ScoringSystem.values())
                .map(system -> {
                    List<Integer> years = history.championshipYears(id, system);
                    return new SystemChampionships(system.name(), years.size(), years);
                })
                .toList();

        return new DriverDetail(
                profile.id(),
                profile.name(),
                profile.firstName(),
                profile.lastName(),
                profile.fullName(),
                profile.abbreviation(),
                profile.permanentNumber(),
                profile.dateOfBirth(),
                profile.dateOfDeath(),
                profile.placeOfBirth(),
                profile.nationalityCountryId(),
                profile.nationalityAlpha2(),
                profile.nationalityName(),
                new DriverCareer(
                        profile.championships(),
                        profile.raceStarts(),
                        profile.wins(),
                        profile.podiums(),
                        profile.poles(),
                        profile.fastestLaps(),
                        profile.points()),
                seasons,
                realChampionshipYears,
                championshipsBySystem);
    }

    static List<DriverSeason> groupSeasons(List<DriverSeasonEntry> entries) {
        Map<Integer, List<ConstructorRef>> byYear = new LinkedHashMap<>();
        for (DriverSeasonEntry entry : entries) {
            byYear.computeIfAbsent(entry.year(), y -> new ArrayList<>())
                    .add(new ConstructorRef(entry.constructorId(), entry.constructorName()));
        }
        return byYear.entrySet().stream()
                .map(e -> new DriverSeason(e.getKey(), List.copyOf(e.getValue())))
                .toList();
    }
}
