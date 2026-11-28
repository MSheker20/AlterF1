package com.msheker.alterf1.data;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Read-only access to driver profiles, season entries, and real championship years. */
@Repository
public class DriverRepository {

    private final JdbcClient jdbc;

    public DriverRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Every driver with at least one championship race entry, sorted by last name then name. */
    public List<DriverSummaryRow> findAll() {
        return jdbc.sql("""
                SELECT id, name, last_name, abbreviation, nationality_country_id, nationality_alpha2,
                       first_year, last_year, championships
                FROM alterf1.drivers
                ORDER BY lower(last_name), lower(name), id
                """)
                .query((rs, n) -> new DriverSummaryRow(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getString("last_name"),
                        rs.getString("abbreviation"),
                        rs.getString("nationality_country_id"),
                        rs.getString("nationality_alpha2"),
                        rs.getInt("first_year"),
                        rs.getInt("last_year"),
                        rs.getInt("championships")))
                .list();
    }

    /** Full profile of one driver, if the driver has at least one championship race entry. */
    public Optional<DriverProfileRow> findById(String id) {
        return jdbc.sql("""
                SELECT id, name, first_name, last_name, full_name, abbreviation, permanent_number,
                       date_of_birth, date_of_death, place_of_birth,
                       nationality_country_id, nationality_alpha2, nationality_name,
                       championships, race_starts, wins, podiums, poles, fastest_laps, points,
                       first_year, last_year
                FROM alterf1.drivers
                WHERE id = :id
                """)
                .param("id", id)
                .query((rs, n) -> new DriverProfileRow(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getString("first_name"),
                        rs.getString("last_name"),
                        rs.getString("full_name"),
                        rs.getString("abbreviation"),
                        rs.getString("permanent_number"),
                        rs.getObject("date_of_birth", LocalDate.class),
                        rs.getObject("date_of_death", LocalDate.class),
                        rs.getString("place_of_birth"),
                        rs.getString("nationality_country_id"),
                        rs.getString("nationality_alpha2"),
                        rs.getString("nationality_name"),
                        rs.getInt("championships"),
                        rs.getInt("race_starts"),
                        rs.getInt("wins"),
                        rs.getInt("podiums"),
                        rs.getInt("poles"),
                        rs.getInt("fastest_laps"),
                        rs.getBigDecimal("points"),
                        rs.getInt("first_year"),
                        rs.getInt("last_year")))
                .optional();
    }

    /** Seasons and constructors the driver raced for, ascending by year and first round driven. */
    public List<DriverSeasonEntry> findSeasons(String driverId) {
        return jdbc.sql("""
                SELECT year, constructor_id, constructor_name
                FROM alterf1.driver_seasons
                WHERE driver_id = :driverId
                ORDER BY year ASC, first_round ASC, constructor_name ASC, constructor_id ASC
                """)
                .param("driverId", driverId)
                .query((rs, n) -> new DriverSeasonEntry(
                        rs.getInt("year"),
                        rs.getString("constructor_id"),
                        rs.getString("constructor_name")))
                .list();
    }

    /** Years in which this driver won the real drivers' championship, ascending. */
    public List<Integer> findRealChampionshipYears(String driverId) {
        return jdbc.sql("""
                SELECT year
                FROM alterf1.season_champions
                WHERE driver_id = :driverId
                ORDER BY year ASC
                """)
                .param("driverId", driverId)
                .query(Integer.class)
                .list();
    }
}
