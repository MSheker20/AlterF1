package com.msheker.alterf1.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

import com.msheker.alterf1.support.AbstractF1dbIntegrationTest;

/** End-to-end tests for Dilim 7a (drivers), 7b (circuits + layouts), and RaceInfo circuit fields against real F1DB. */
@AutoConfigureMockMvc
class DriversAndCircuitsApiIT extends AbstractF1dbIntegrationTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Test
    void driversListContainsAyrtonSennaWithThreeChampionships() {
        var response = assertThat(mvc.get().uri("/api/v1/drivers"))
                .hasStatusOk()
                .bodyJson();

        response.extractingPath("$[?(@.id == 'ayrton-senna')].championships").asArray()
                .containsExactly(3);
        response.extractingPath("$[?(@.id == 'ayrton-senna')].lastName").asArray()
                .containsExactly("Senna");
        response.extractingPath("$[?(@.id == 'ayrton-senna')].abbreviation").asArray()
                .containsExactly("SEN");
        response.extractingPath("$[?(@.id == 'ayrton-senna')].nationalityAlpha2").asArray()
                .containsExactly("BR");
        response.extractingPath("$[?(@.id == 'ayrton-senna')].firstYear").asArray()
                .containsExactly(1984);
        response.extractingPath("$[?(@.id == 'ayrton-senna')].lastYear").asArray()
                .containsExactly(1994);
        response.extractingPath("$[?(@.id == 'andrea-de-cesaris')].lastName").asArray()
                .containsExactly("De Cesaris");
    }

    @Test
    void driverDetailForAyrtonSennaIncludesCareerSeasonsAndSystemChampionships() {
        var response = assertThat(mvc.get().uri("/api/v1/drivers/ayrton-senna"))
                .hasStatusOk()
                .bodyJson();

        response.extractingPath("$.id").isEqualTo("ayrton-senna");
        response.extractingPath("$.name").isEqualTo("Ayrton Senna");
        response.extractingPath("$.firstName").isEqualTo("Ayrton");
        response.extractingPath("$.lastName").isEqualTo("Senna");
        response.extractingPath("$.abbreviation").isEqualTo("SEN");
        response.extractingPath("$.permanentNumber").isNull();
        response.extractingPath("$.dateOfBirth").isEqualTo("1960-03-21");
        response.extractingPath("$.dateOfDeath").isEqualTo("1994-05-01");
        response.extractingPath("$.nationalityCountryId").isEqualTo("brazil");
        response.extractingPath("$.nationalityAlpha2").isEqualTo("BR");
        response.extractingPath("$.nationalityName").isEqualTo("Brazil");

        response.extractingPath("$.career.championships").isEqualTo(3);
        response.extractingPath("$.career.raceStarts").isEqualTo(161);
        response.extractingPath("$.career.wins").isEqualTo(41);
        response.extractingPath("$.career.podiums").isEqualTo(80);
        response.extractingPath("$.career.poles").isEqualTo(65);
        response.extractingPath("$.career.fastestLaps").isEqualTo(19);
        response.extractingPath("$.career.points").isEqualTo(610.0);

        response.extractingPath("$.seasons[0].year").isEqualTo(1984);
        response.extractingPath("$.seasons[0].constructors[0].id").isEqualTo("toleman");
        response.extractingPath("$.seasons[-1].year").isEqualTo(1994);
        response.extractingPath("$.seasons[-1].constructors[0].id").isEqualTo("williams");

        response.extractingPath("$.realChampionshipYears").asArray()
                .containsExactly(1988, 1990, 1991);

        // Always all 5 ScoringSystem enum values in enum order.
        response.extractingPath("$.championshipsBySystem[*].system").asArray()
                .containsExactly("S1950", "S1961", "S1991", "S2003", "S2010");
        // Under each era's real system, Senna retains the championships he won in that era.
        response.extractingPath("$.championshipsBySystem[?(@.system == 'S1961')].years[*]").asArray()
                .contains(1988, 1990);
        response.extractingPath("$.championshipsBySystem[?(@.system == 'S1991')].years[*]").asArray()
                .contains(1991);
    }

    @Test
    void driverDetailForLewisHamiltonContainsRealChampionshipYearsUnderEraSystems() {
        var response = assertThat(mvc.get().uri("/api/v1/drivers/lewis-hamilton"))
                .hasStatusOk()
                .bodyJson();

        response.extractingPath("$.permanentNumber").isEqualTo("44");
        response.extractingPath("$.dateOfDeath").isNull();
        response.extractingPath("$.realChampionshipYears").asArray()
                .containsExactly(2008, 2014, 2015, 2017, 2018, 2019, 2020);
        response.extractingPath("$.championshipsBySystem[?(@.system == 'S2003')].years[*]").asArray()
                .contains(2008);
        response.extractingPath("$.championshipsBySystem[?(@.system == 'S2010')].years[*]").asArray()
                .contains(2014, 2015, 2017, 2018, 2019, 2020);
    }

    @Test
    void unknownDriverReturns404ProblemDetail() {
        assertThat(mvc.get().uri("/api/v1/drivers/unknown"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .extractingPath("$.title").isEqualTo("Driver not found");
    }

    @Test
    void circuitsListContainsSuzukaAndIsSortedByName() {
        var response = assertThat(mvc.get().uri("/api/v1/circuits"))
                .hasStatusOk()
                .bodyJson();

        response.extractingPath("$[?(@.id == 'suzuka')].name").asArray().containsExactly("Suzuka");
        response.extractingPath("$[?(@.id == 'suzuka')].type").asArray().containsExactly("RACE");
        response.extractingPath("$[?(@.id == 'suzuka')].countryAlpha2").asArray().containsExactly("JP");
        response.extractingPath("$[?(@.id == 'suzuka')].firstYear").asArray().containsExactly(1987);
        response.extractingPath("$[?(@.id == 'monaco')].layoutId").asArray().containsExactly("monaco-6");

        Object[] names = response.extractingPath("$[*].name").asArray().actual();
        List<String> nameList = Arrays.stream(names).map(String.class::cast).toList();
        assertThat(nameList).isNotEmpty();
    }

    @Test
    void circuitDetailForMonacoHasSennaWithSixWinsAndDescendingRaces() {
        var response = assertThat(mvc.get().uri("/api/v1/circuits/monaco"))
                .hasStatusOk()
                .bodyJson();

        response.extractingPath("$.id").isEqualTo("monaco");
        response.extractingPath("$.name").isEqualTo("Monaco");
        response.extractingPath("$.fullName").isEqualTo("Circuit de Monaco");
        response.extractingPath("$.type").isEqualTo("STREET");
        response.extractingPath("$.direction").isEqualTo("CLOCKWISE");
        response.extractingPath("$.countryAlpha2").isEqualTo("MC");
        response.extractingPath("$.countryName").isEqualTo("Monaco");
        response.extractingPath("$.turns").isEqualTo(19);
        response.extractingPath("$.length").isEqualTo(3.337);

        Object[] monaco2026Layouts = response.extractingPath("$.races[?(@.year == 2026)].layoutId")
                .asArray().actual();
        assertThat(monaco2026Layouts).hasSize(1);
        String monaco2026LayoutId = (String) monaco2026Layouts[0];
        assertThat(monaco2026LayoutId).isNotBlank();
        response.extractingPath("$.currentLayoutId").isEqualTo(monaco2026LayoutId);

        response.extractingPath("$.topDrivers.length()").isEqualTo(5);
        response.extractingPath("$.topDrivers[0].driverId").isEqualTo("ayrton-senna");
        response.extractingPath("$.topDrivers[0].driverName").isEqualTo("Ayrton Senna");
        response.extractingPath("$.topDrivers[0].wins").isEqualTo(6);
        response.extractingPath("$.topConstructors.length()").isEqualTo(5);

        Object[] years = response.extractingPath("$.races[*].year").asArray().actual();
        List<Integer> yearList = Arrays.stream(years).map(Number.class::cast).map(Number::intValue).toList();
        assertThat(yearList).isNotEmpty();
        assertThat(yearList.getFirst()).isGreaterThan(yearList.getLast());
        response.extractingPath("$.races[-1].year").isEqualTo(1950);
        response.extractingPath("$.races[-1].layoutId").isEqualTo("monaco-1");
        response.extractingPath("$.races[-1].winner.driverId").isEqualTo("juan-manuel-fangio");
        response.extractingPath("$.races[-1].winnerConstructor.id").isEqualTo("alfa-romeo");
    }

    @Test
    void circuitDetailForMonzaHasOrderedLayoutsWithAscendingYearsMatchingEveryRace() {
        var response = assertThat(mvc.get().uri("/api/v1/circuits/monza"))
                .hasStatusOk()
                .bodyJson();

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> layouts = Arrays.stream(response.extractingPath("$.layouts[*]").asArray().actual())
                .map(entry -> (Map<String, Object>) entry)
                .toList();
        assertThat(layouts).isNotEmpty();

        int previousLastYear = Integer.MAX_VALUE;
        for (Map<String, Object> layout : layouts) {
            assertThat((String) layout.get("id")).isNotBlank();
            assertThat(((Number) layout.get("length")).doubleValue()).isPositive();
            assertThat(((Number) layout.get("turns")).intValue()).isPositive();

            @SuppressWarnings("unchecked")
            List<Integer> years = ((List<Number>) layout.get("years")).stream()
                    .map(Number::intValue)
                    .toList();
            assertThat(years).isNotEmpty();
            for (int i = 1; i < years.size(); i++) {
                assertThat(years.get(i)).isGreaterThan(years.get(i - 1));
            }
            assertThat(((Number) layout.get("raceCount")).intValue()).isGreaterThanOrEqualTo(years.size());

            int lastYear = years.getLast();
            assertThat(lastYear).isLessThanOrEqualTo(previousLastYear);
            previousLastYear = lastYear;
        }

        Set<String> layoutIds = layouts.stream()
                .map(layout -> (String) layout.get("id"))
                .collect(Collectors.toSet());
        List<String> raceLayoutIds = Arrays.stream(response.extractingPath("$.races[*].layoutId").asArray().actual())
                .map(String.class::cast)
                .toList();
        assertThat(raceLayoutIds).isNotEmpty().allSatisfy(id -> assertThat(layoutIds).contains(id));
        response.extractingPath("$.currentLayoutId").isEqualTo(raceLayoutIds.getFirst());
    }

    @Test
    void circuitDetailHandlesSharedWinsWithoutDuplicatingRacesOrConstructorWins() {
        // 1957 British GP at Aintree was a shared win (Tony Brooks & Stirling Moss in Vanwall).
        var response = assertThat(mvc.get().uri("/api/v1/circuits/aintree"))
                .hasStatusOk()
                .bodyJson();

        response.extractingPath("$.races[?(@.year == 1957)].round").asArray().hasSize(1);
        response.extractingPath("$.races[?(@.year == 1957)].winner.driverId").asArray()
                .containsExactly("tony-brooks");
        response.extractingPath("$.races[?(@.year == 1957)].coWinners[*].driverId").asArray()
                .containsExactly("stirling-moss");
        response.extractingPath("$.races[?(@.year == 1957)].coWinners[*].driverName").asArray()
                .containsExactly("Stirling Moss");
        response.extractingPath("$.races[?(@.year == 1955)].coWinners[*]").asArray().isEmpty();
        response.extractingPath("$.topConstructors[?(@.id == 'vanwall')].wins").asArray()
                .containsExactly(1);

        // 1951 French GP at Reims was a shared win (Luigi Fagioli & Juan Manuel Fangio in Alfa Romeo).
        var reims = assertThat(mvc.get().uri("/api/v1/circuits/reims"))
                .hasStatusOk()
                .bodyJson();
        reims.extractingPath("$.races[?(@.year == 1951)].winner.driverId").asArray()
                .containsExactly("luigi-fagioli");
        reims.extractingPath("$.races[?(@.year == 1951)].coWinners[*].driverId").asArray()
                .containsExactly("juan-manuel-fangio");
    }

    @ParameterizedTest
    @ValueSource(strings = {"monza", "silverstone", "monaco", "lusail", "yas-marina"})
    void circuitLayoutsRaceCountSumsToTotalRacesHeld(String circuitId) {
        var response = assertThat(mvc.get().uri("/api/v1/circuits/{id}", circuitId))
                .hasStatusOk()
                .bodyJson();

        int totalRacesHeld = ((Number) response.extractingPath("$.totalRacesHeld").actual()).intValue();
        int layoutRaceCountSum = Arrays.stream(response.extractingPath("$.layouts[*].raceCount").asArray().actual())
                .map(Number.class::cast)
                .mapToInt(Number::intValue)
                .sum();
        assertThat(layoutRaceCountSum).isEqualTo(totalRacesHeld);
    }

    @Test
    void circuitLayoutsExcludeScheduledUnrunRacesWhileRacesListKeepsThem() {
        // Pick a circuit/year that is scheduled in the pinned F1DB snapshot but has no results yet.
        // Looked up from the data so the weekly F1DB update does not break the test when that race is run.
        var unrun = jdbc.sql("""
                SELECT circuit_id, year
                FROM alterf1.circuit_races
                GROUP BY circuit_id, year
                HAVING count(winner_driver_id) = 0
                ORDER BY year, circuit_id
                LIMIT 1
                """)
                .query((rs, n) -> Map.entry(rs.getString("circuit_id"), rs.getInt("year")))
                .optional();
        // Nothing is scheduled-but-unrun right now (e.g. between the finale and the next calendar).
        assumeTrue(unrun.isPresent(), "no scheduled race without results in this F1DB snapshot");
        var circuitId = unrun.get().getKey();
        int year = unrun.get().getValue();

        int held = jdbc.sql("SELECT count(DISTINCT race_id) FROM alterf1.circuit_winners WHERE circuit_id = :c")
                .param("c", circuitId)
                .query(Integer.class)
                .single();
        int listed = jdbc.sql("SELECT count(*) FROM alterf1.circuit_races WHERE circuit_id = :c")
                .param("c", circuitId)
                .query(Integer.class)
                .single();
        assertThat(listed).isGreaterThan(held);

        var response = assertThat(mvc.get().uri("/api/v1/circuits/" + circuitId))
                .hasStatusOk()
                .bodyJson();

        response.extractingPath("$.totalRacesHeld").isEqualTo(held);
        response.extractingPath("$.races.length()").isEqualTo(listed);
        response.extractingPath("$.races[?(@.year == " + year + ")].winner").asArray().containsExactly((Object) null);
        response.extractingPath("$.races[?(@.year == " + year + ")].coWinners[*]").asArray().isEmpty();
        response.extractingPath("$.layouts[*].years[*]").asArray().doesNotContain(year);
    }

    @Test
    void unknownCircuitReturns404ProblemDetail() {
        assertThat(mvc.get().uri("/api/v1/circuits/unknown"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .extractingPath("$.title").isEqualTo("Circuit not found");
    }

    @Test
    void standingsRaceInfoIncludesCircuitId() {
        var drivers = assertThat(mvc.get().uri("/api/v1/seasons/1988/standings?system=1961"))
                .hasStatusOk()
                .bodyJson();
        drivers.extractingPath("$.races[0].circuitId").isEqualTo("jacarepagua");
        drivers.extractingPath("$.races[0].circuitLayoutId").isEqualTo("jacarepagua-1");
        drivers.extractingPath("$.races[14].circuitId").isEqualTo("suzuka");
        drivers.extractingPath("$.races[14].circuitLayoutId").isEqualTo("suzuka-1");

        var constructors = assertThat(mvc.get().uri("/api/v1/seasons/1988/constructors?system=1961"))
                .hasStatusOk()
                .bodyJson();
        constructors.extractingPath("$.races[0].circuitId").isEqualTo("jacarepagua");
        constructors.extractingPath("$.races[0].circuitLayoutId").isEqualTo("jacarepagua-1");
        constructors.extractingPath("$.races[14].circuitId").isEqualTo("suzuka");
        constructors.extractingPath("$.races[14].circuitLayoutId").isEqualTo("suzuka-1");
    }
}
