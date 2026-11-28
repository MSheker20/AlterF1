package com.msheker.alterf1.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.msheker.alterf1.api.DriverDtos.ConstructorRef;
import com.msheker.alterf1.api.DriverDtos.DriverDetail;
import com.msheker.alterf1.api.DriverDtos.DriverSeason;
import com.msheker.alterf1.api.DriverDtos.DriverSummary;
import com.msheker.alterf1.api.DriverDtos.SystemChampionships;
import com.msheker.alterf1.core.ScoringSystem;
import com.msheker.alterf1.data.DriverProfileRow;
import com.msheker.alterf1.data.DriverRepository;
import com.msheker.alterf1.data.DriverSeasonEntry;
import com.msheker.alterf1.data.DriverSummaryRow;

class DriverServiceTest {

    private final DriverRepository repository = mock(DriverRepository.class);
    private final ChampionshipHistoryCache history = mock(ChampionshipHistoryCache.class);
    private final DriverService service = new DriverService(repository, history);

    @Test
    void mapsDriverSummariesIncludingLastName() {
        when(repository.findAll()).thenReturn(List.of(
                new DriverSummaryRow("andrea-de-cesaris", "Andrea de Cesaris", "De Cesaris",
                        "DEC", "italy", "IT", 1980, 1994, 0),
                new DriverSummaryRow("ayrton-senna", "Ayrton Senna", "Senna",
                        "SEN", "brazil", "BR", 1984, 1994, 3)));

        List<DriverSummary> summaries = service.drivers();

        assertThat(summaries).containsExactly(
                new DriverSummary("andrea-de-cesaris", "Andrea de Cesaris", "De Cesaris",
                        "DEC", "italy", "IT", 1980, 1994, 0),
                new DriverSummary("ayrton-senna", "Ayrton Senna", "Senna",
                        "SEN", "brazil", "BR", 1984, 1994, 3));
    }

    @Test
    void groupsMultipleConstructorsPerSeasonPreservingOrder() {
        List<DriverSeason> seasons = DriverService.groupSeasons(List.of(
                new DriverSeasonEntry(1954, "maserati", "Maserati"),
                new DriverSeasonEntry(1954, "mercedes", "Mercedes"),
                new DriverSeasonEntry(1955, "mercedes", "Mercedes")));

        assertThat(seasons).containsExactly(
                new DriverSeason(1954, List.of(
                        new ConstructorRef("maserati", "Maserati"),
                        new ConstructorRef("mercedes", "Mercedes"))),
                new DriverSeason(1955, List.of(
                        new ConstructorRef("mercedes", "Mercedes"))));
    }

    @Test
    void buildsDriverDetailWithAllFiveScoringSystemsInEnumOrder() {
        DriverProfileRow profile = new DriverProfileRow(
                "ayrton-senna", "Ayrton Senna", "Ayrton", "Senna", "Ayrton Senna da Silva",
                "SEN", null, LocalDate.of(1960, 3, 21), LocalDate.of(1994, 5, 1), "São Paulo",
                "brazil", "BR", "Brazil", 3, 161, 41, 80, 65, 19, new BigDecimal("610.00"), 1984, 1994);
        when(repository.findById("ayrton-senna")).thenReturn(Optional.of(profile));
        when(repository.findSeasons("ayrton-senna")).thenReturn(List.of(
                new DriverSeasonEntry(1988, "mclaren", "McLaren"),
                new DriverSeasonEntry(1991, "mclaren", "McLaren")));
        when(repository.findRealChampionshipYears("ayrton-senna")).thenReturn(List.of(1988, 1990, 1991));
        when(history.championshipYears("ayrton-senna", ScoringSystem.S1950)).thenReturn(List.of(1988, 1990, 1991));
        when(history.championshipYears("ayrton-senna", ScoringSystem.S1961)).thenReturn(List.of(1988, 1990, 1991));
        when(history.championshipYears("ayrton-senna", ScoringSystem.S1991)).thenReturn(List.of(1991));
        when(history.championshipYears("ayrton-senna", ScoringSystem.S2003)).thenReturn(List.of());
        when(history.championshipYears("ayrton-senna", ScoringSystem.S2010)).thenReturn(List.of(1991));

        DriverDetail detail = service.driver("ayrton-senna");

        assertThat(detail.id()).isEqualTo("ayrton-senna");
        assertThat(detail.career().championships()).isEqualTo(3);
        assertThat(detail.career().points()).isEqualByComparingTo("610.00");
        assertThat(detail.realChampionshipYears()).containsExactly(1988, 1990, 1991);
        assertThat(detail.championshipsBySystem()).containsExactly(
                new SystemChampionships("S1950", 3, List.of(1988, 1990, 1991)),
                new SystemChampionships("S1961", 3, List.of(1988, 1990, 1991)),
                new SystemChampionships("S1991", 1, List.of(1991)),
                new SystemChampionships("S2003", 0, List.of()),
                new SystemChampionships("S2010", 1, List.of(1991)));
    }

    @Test
    void throwsNotFoundForUnknownDriver() {
        when(repository.findById("unknown")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.driver("unknown"))
                .isInstanceOf(DriverNotFoundException.class)
                .satisfies(e -> assertThat(ApiExceptions.isClientError(e)).isTrue());
    }
}
