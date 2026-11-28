package com.msheker.alterf1.api;

import java.util.List;

import org.springframework.stereotype.Service;

import com.msheker.alterf1.api.CircuitDtos.CircuitDetail;
import com.msheker.alterf1.api.CircuitDtos.CircuitLayout;
import com.msheker.alterf1.api.CircuitDtos.CircuitRace;
import com.msheker.alterf1.api.CircuitDtos.CircuitSummary;
import com.msheker.alterf1.api.CircuitDtos.TopConstructor;
import com.msheker.alterf1.api.CircuitDtos.TopDriver;
import com.msheker.alterf1.api.CircuitDtos.WinnerConstructor;
import com.msheker.alterf1.api.CircuitDtos.WinnerDriver;
import com.msheker.alterf1.data.CircuitProfileRow;
import com.msheker.alterf1.data.CircuitRaceRow;
import com.msheker.alterf1.data.CircuitRepository;

/** Circuit index and detail assembly (layouts, race history, and top winners). */
@Service
public class CircuitService {

    static final int TOP_LIMIT = 5;

    private final CircuitRepository repository;

    public CircuitService(CircuitRepository repository) {
        this.repository = repository;
    }

    public List<CircuitSummary> circuits() {
        return repository.findAll().stream()
                .map(row -> new CircuitSummary(
                        row.id(),
                        row.name(),
                        row.placeName(),
                        row.countryId(),
                        row.countryAlpha2(),
                        row.type(),
                        row.totalRacesHeld(),
                        row.firstYear(),
                        row.lastYear(),
                        row.layoutId()))
                .toList();
    }

    public CircuitDetail circuit(String id) {
        CircuitProfileRow profile = repository.findById(id)
                .orElseThrow(() -> new CircuitNotFoundException(id));

        List<CircuitLayout> layouts = repository.findLayouts(id).stream()
                .map(row -> new CircuitLayout(row.id(), row.length(), row.turns(), row.years(), row.raceCount()))
                .toList();
        List<CircuitRace> races = repository.findRaces(id).stream()
                .map(CircuitService::toRace)
                .toList();
        List<TopDriver> topDrivers = repository.findTopDrivers(id, TOP_LIMIT).stream()
                .map(row -> new TopDriver(row.driverId(), row.driverName(), row.wins()))
                .toList();
        List<TopConstructor> topConstructors = repository.findTopConstructors(id, TOP_LIMIT).stream()
                .map(row -> new TopConstructor(row.id(), row.name(), row.wins()))
                .toList();

        return new CircuitDetail(
                profile.id(),
                profile.name(),
                profile.fullName(),
                profile.previousNames(),
                profile.type(),
                profile.direction(),
                profile.placeName(),
                profile.countryId(),
                profile.countryAlpha2(),
                profile.countryName(),
                profile.length(),
                profile.turns(),
                profile.totalRacesHeld(),
                profile.currentLayoutId(),
                layouts,
                races,
                topDrivers,
                topConstructors);
    }

    static CircuitRace toRace(CircuitRaceRow row) {
        WinnerDriver winner = row.winnerDriverId() == null ? null
                : new WinnerDriver(row.winnerDriverId(), row.winnerDriverName());
        List<WinnerDriver> coWinners = row.coWinners() == null ? List.of()
                : row.coWinners().stream()
                        .map(co -> new WinnerDriver(co.driverId(), co.driverName()))
                        .toList();
        WinnerConstructor winnerConstructor = row.winnerConstructorId() == null ? null
                : new WinnerConstructor(row.winnerConstructorId(), row.winnerConstructorName());
        return new CircuitRace(
                row.year(),
                row.round(),
                row.grandPrixId(),
                row.grandPrixName(),
                row.layoutId(),
                winner,
                coWinners,
                winnerConstructor);
    }
}
