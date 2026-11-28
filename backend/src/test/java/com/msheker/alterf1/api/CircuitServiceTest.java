package com.msheker.alterf1.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.msheker.alterf1.api.CircuitDtos.CircuitDetail;
import com.msheker.alterf1.api.CircuitDtos.CircuitLayout;
import com.msheker.alterf1.api.CircuitDtos.CircuitRace;
import com.msheker.alterf1.api.CircuitDtos.CircuitSummary;
import com.msheker.alterf1.api.CircuitDtos.TopConstructor;
import com.msheker.alterf1.api.CircuitDtos.TopDriver;
import com.msheker.alterf1.api.CircuitDtos.WinnerConstructor;
import com.msheker.alterf1.api.CircuitDtos.WinnerDriver;
import com.msheker.alterf1.data.CircuitLayoutRow;
import com.msheker.alterf1.data.CircuitProfileRow;
import com.msheker.alterf1.data.CircuitRaceRow;
import com.msheker.alterf1.data.CircuitRepository;
import com.msheker.alterf1.data.CircuitSummaryRow;
import com.msheker.alterf1.data.CircuitTopConstructorRow;
import com.msheker.alterf1.data.CircuitTopDriverRow;

class CircuitServiceTest {

    private final CircuitRepository repository = mock(CircuitRepository.class);
    private final CircuitService service = new CircuitService(repository);

    @Test
    void mapsCircuitSummariesWithLayoutId() {
        when(repository.findAll()).thenReturn(List.of(
                new CircuitSummaryRow("monaco", "Monaco", "Monte Carlo", "monaco", "MC", "STREET", 72, 1950, 2026,
                        "monaco-6"),
                new CircuitSummaryRow("historic", "Historic", "Town", "italy", "IT", "ROAD", 1, 1957, 1957, null)));

        List<CircuitSummary> circuits = service.circuits();

        assertThat(circuits).extracting(CircuitSummary::id, CircuitSummary::layoutId)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("monaco", "monaco-6"),
                        org.assertj.core.groups.Tuple.tuple("historic", null));
    }

    @Test
    void mapsRacesWithAndWithoutWinners() {
        CircuitRace finished = CircuitService.toRace(new CircuitRaceRow(
                2024, 8, "monaco", "Monaco", "monaco-6",
                "charles-leclerc", "Charles Leclerc", List.of(), "ferrari", "Ferrari"));
        CircuitRace shared = CircuitService.toRace(new CircuitRaceRow(
                1957, 5, "great-britain", "British Grand Prix", "aintree-1",
                "tony-brooks", "Tony Brooks",
                List.of(new CircuitRaceRow.CoWinner("stirling-moss", "Stirling Moss")),
                "vanwall", "Vanwall"));
        CircuitRace scheduled = CircuitService.toRace(new CircuitRaceRow(
                2026, 22, "qatar", "Qatar", "lusail-1", null, null, List.of(), null, null));

        assertThat(finished.layoutId()).isEqualTo("monaco-6");
        assertThat(finished.winner()).isEqualTo(new WinnerDriver("charles-leclerc", "Charles Leclerc"));
        assertThat(finished.coWinners()).isEmpty();
        assertThat(finished.winnerConstructor()).isEqualTo(new WinnerConstructor("ferrari", "Ferrari"));
        assertThat(shared.winner()).isEqualTo(new WinnerDriver("tony-brooks", "Tony Brooks"));
        assertThat(shared.coWinners()).containsExactly(new WinnerDriver("stirling-moss", "Stirling Moss"));
        assertThat(shared.winnerConstructor()).isEqualTo(new WinnerConstructor("vanwall", "Vanwall"));
        assertThat(scheduled.layoutId()).isEqualTo("lusail-1");
        assertThat(scheduled.winner()).isNull();
        assertThat(scheduled.coWinners()).isEmpty();
        assertThat(scheduled.winnerConstructor()).isNull();
    }

    @Test
    void assemblesCircuitDetailWithTopFiveLimit() {
        CircuitProfileRow profile = new CircuitProfileRow(
                "monaco", "Monaco", "Circuit de Monaco", null, "STREET", "CLOCKWISE",
                "Monte Carlo", "monaco", "MC", "Monaco", new BigDecimal("3.337"), 19, 72, "monaco-6");
        when(repository.findById("monaco")).thenReturn(Optional.of(profile));
        when(repository.findLayouts("monaco")).thenReturn(List.of(
                new CircuitLayoutRow("monaco-6", new BigDecimal("3.337"), 19, List.of(2003, 2026), 23),
                new CircuitLayoutRow("monaco-5", new BigDecimal("3.328"), 20, List.of(1986, 1993, 2002), 17)));
        when(repository.findRaces("monaco")).thenReturn(List.of(
                new CircuitRaceRow(1993, 6, "monaco", "Monaco", "monaco-5",
                        "ayrton-senna", "Ayrton Senna", List.of(), "mclaren", "McLaren")));
        when(repository.findTopDrivers("monaco", 5)).thenReturn(List.of(
                new CircuitTopDriverRow("ayrton-senna", "Ayrton Senna", 6)));
        when(repository.findTopConstructors("monaco", 5)).thenReturn(List.of(
                new CircuitTopConstructorRow("mclaren", "McLaren", 15)));

        CircuitDetail detail = service.circuit("monaco");

        assertThat(detail.id()).isEqualTo("monaco");
        assertThat(detail.length()).isEqualByComparingTo("3.337");
        assertThat(detail.currentLayoutId()).isEqualTo("monaco-6");
        assertThat(detail.layouts()).containsExactly(
                new CircuitLayout("monaco-6", new BigDecimal("3.337"), 19, List.of(2003, 2026), 23),
                new CircuitLayout("monaco-5", new BigDecimal("3.328"), 20, List.of(1986, 1993, 2002), 17));
        assertThat(detail.races().getFirst().layoutId()).isEqualTo("monaco-5");
        assertThat(detail.topDrivers()).containsExactly(new TopDriver("ayrton-senna", "Ayrton Senna", 6));
        assertThat(detail.topConstructors()).containsExactly(new TopConstructor("mclaren", "McLaren", 15));
        verify(repository).findLayouts("monaco");
        verify(repository).findTopDrivers("monaco", CircuitService.TOP_LIMIT);
        verify(repository).findTopConstructors("monaco", CircuitService.TOP_LIMIT);
    }

    @Test
    void throwsNotFoundForUnknownCircuit() {
        when(repository.findById("unknown")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.circuit("unknown"))
                .isInstanceOf(CircuitNotFoundException.class)
                .satisfies(e -> assertThat(ApiExceptions.isClientError(e)).isTrue());
    }
}
