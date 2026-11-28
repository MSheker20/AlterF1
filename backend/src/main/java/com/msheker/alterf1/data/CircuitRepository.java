package com.msheker.alterf1.data;

import java.sql.Array;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Read-only access to circuits, their layouts, Grand Prix history, and top winners. */
@Repository
public class CircuitRepository {

    private final JdbcClient jdbc;

    public CircuitRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Every circuit that held at least one championship Grand Prix, sorted by name. */
    public List<CircuitSummaryRow> findAll() {
        return jdbc.sql("""
                SELECT id, name, place_name, country_id, country_alpha2, type,
                       total_races_held, first_year, last_year, current_layout_id
                FROM alterf1.circuits
                ORDER BY lower(name), id
                """)
                .query((rs, n) -> new CircuitSummaryRow(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getString("place_name"),
                        rs.getString("country_id"),
                        rs.getString("country_alpha2"),
                        rs.getString("type"),
                        rs.getInt("total_races_held"),
                        rs.getInt("first_year"),
                        rs.getInt("last_year"),
                        rs.getString("current_layout_id")))
                .list();
    }

    /** Full details of one circuit, if it has held at least one championship Grand Prix. */
    public Optional<CircuitProfileRow> findById(String id) {
        return jdbc.sql("""
                SELECT id, name, full_name, previous_names, type, direction, place_name,
                       country_id, country_alpha2, country_name, length, turns, total_races_held,
                       current_layout_id
                FROM alterf1.circuits
                WHERE id = :id
                """)
                .param("id", id)
                .query((rs, n) -> new CircuitProfileRow(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getString("full_name"),
                        rs.getString("previous_names"),
                        rs.getString("type"),
                        rs.getString("direction"),
                        rs.getString("place_name"),
                        rs.getString("country_id"),
                        rs.getString("country_alpha2"),
                        rs.getString("country_name"),
                        rs.getBigDecimal("length"),
                        rs.getInt("turns"),
                        rs.getInt("total_races_held"),
                        rs.getString("current_layout_id")))
                .optional();
    }

    /** Layouts used by at least one Grand Prix at this circuit, ordered by last year descending. */
    public List<CircuitLayoutRow> findLayouts(String circuitId) {
        return jdbc.sql("""
                SELECT id, length, turns, years, race_count
                FROM alterf1.circuit_layouts
                WHERE circuit_id = :circuitId
                ORDER BY last_year DESC, last_race_order DESC, id DESC
                """)
                .param("circuitId", circuitId)
                .query((rs, n) -> new CircuitLayoutRow(
                        rs.getString("id"),
                        rs.getBigDecimal("length"),
                        rs.getInt("turns"),
                        readIntArray(rs.getArray("years")),
                        rs.getInt("race_count")))
                .list();
    }

    /** All Grands Prix at a circuit, descending by year then round. */
    public List<CircuitRaceRow> findRaces(String circuitId) {
        return jdbc.sql("""
                SELECT year, round, grand_prix_id, grand_prix_name, layout_id,
                       winner_driver_id, winner_driver_name,
                       co_winner_driver_ids, co_winner_driver_names,
                       winner_constructor_id, winner_constructor_name
                FROM alterf1.circuit_races
                WHERE circuit_id = :circuitId
                ORDER BY year DESC, round DESC
                """)
                .param("circuitId", circuitId)
                .query((rs, n) -> new CircuitRaceRow(
                        rs.getInt("year"),
                        rs.getInt("round"),
                        rs.getString("grand_prix_id"),
                        rs.getString("grand_prix_name"),
                        rs.getString("layout_id"),
                        rs.getString("winner_driver_id"),
                        rs.getString("winner_driver_name"),
                        readCoWinners(
                                rs.getArray("co_winner_driver_ids"),
                                rs.getArray("co_winner_driver_names")),
                        rs.getString("winner_constructor_id"),
                        rs.getString("winner_constructor_name")))
                .list();
    }

    private static List<CircuitRaceRow.CoWinner> readCoWinners(Array idsArray, Array namesArray) throws SQLException {
        List<String> ids = readStringArray(idsArray);
        List<String> names = readStringArray(namesArray);
        if (ids.size() != names.size()) {
            throw new IllegalStateException(
                    "Mismatched co-winner arrays: " + ids.size() + " ids vs " + names.size() + " names");
        }
        if (ids.isEmpty()) {
            return List.of();
        }
        List<CircuitRaceRow.CoWinner> coWinners = new ArrayList<>(ids.size());
        for (int i = 0; i < ids.size(); i++) {
            coWinners.add(new CircuitRaceRow.CoWinner(ids.get(i), names.get(i)));
        }
        return List.copyOf(coWinners);
    }

    private static List<String> readStringArray(Array array) throws SQLException {
        if (array == null) {
            return List.of();
        }
        try {
            return List.of((String[]) array.getArray());
        } finally {
            array.free();
        }
    }

    private static List<Integer> readIntArray(Array array) throws SQLException {
        if (array == null) {
            return List.of();
        }
        try {
            return List.of((Integer[]) array.getArray());
        } finally {
            array.free();
        }
    }

    /** Top drivers by Grand Prix wins at this circuit, ties broken by driver name. */
    public List<CircuitTopDriverRow> findTopDrivers(String circuitId, int limit) {
        return jdbc.sql("""
                SELECT driver_id, driver_name, COUNT(DISTINCT race_id) AS wins
                FROM alterf1.circuit_winners
                WHERE circuit_id = :circuitId
                GROUP BY driver_id, driver_name
                ORDER BY wins DESC, driver_name ASC, driver_id ASC
                LIMIT :limit
                """)
                .param("circuitId", circuitId)
                .param("limit", limit)
                .query((rs, n) -> new CircuitTopDriverRow(
                        rs.getString("driver_id"),
                        rs.getString("driver_name"),
                        rs.getInt("wins")))
                .list();
    }

    /** Top constructors (chassis) by Grand Prix wins at this circuit, ties broken by constructor name. */
    public List<CircuitTopConstructorRow> findTopConstructors(String circuitId, int limit) {
        return jdbc.sql("""
                SELECT constructor_id AS id, constructor_name AS name, COUNT(DISTINCT race_id) AS wins
                FROM alterf1.circuit_winners
                WHERE circuit_id = :circuitId
                GROUP BY constructor_id, constructor_name
                ORDER BY wins DESC, constructor_name ASC, constructor_id ASC
                LIMIT :limit
                """)
                .param("circuitId", circuitId)
                .param("limit", limit)
                .query((rs, n) -> new CircuitTopConstructorRow(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getInt("wins")))
                .list();
    }
}
