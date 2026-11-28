-- Flyway afterMigrate callback: runs at the end of every migrate.
--
-- The f1db schema is dropped and reloaded (CASCADE) whenever the pinned F1DB
-- release changes, which also drops every view built on top of it. Recreating the
-- views here, on every start, keeps them in step with whatever F1DB is loaded.
-- Views are dropped and created (not CREATE OR REPLACE) so columns can be renamed or
-- removed later; Flyway runs this callback in one transaction, so readers never see a gap.
-- security_invoker: the views run with the caller's rights, not the owner's.

DROP VIEW IF EXISTS alterf1.season_race_results;
DROP VIEW IF EXISTS alterf1.season_champions;
DROP VIEW IF EXISTS alterf1.season_driver_standings;
DROP VIEW IF EXISTS alterf1.season_constructor_standings;
DROP VIEW IF EXISTS alterf1.seasons;
DROP VIEW IF EXISTS alterf1.season_fastest_laps;
DROP VIEW IF EXISTS alterf1.drivers;
DROP VIEW IF EXISTS alterf1.driver_seasons;
DROP VIEW IF EXISTS alterf1.circuits;
DROP VIEW IF EXISTS alterf1.circuit_layouts;
DROP VIEW IF EXISTS alterf1.circuit_races;
DROP VIEW IF EXISTS alterf1.circuit_winners;

-- One row per driver per points-paying session (Grand Prix or sprint) of a season.
-- This is the only input the standings engine needs; one query per season.
CREATE VIEW alterf1.season_race_results WITH (security_invoker = true) AS
SELECT
    r.year,
    r.round,
    r.id                                          AS race_id,
    r.grand_prix_id,
    r.circuit_id,
    r.circuit_layout_id,
    r.date                                        AS race_date,
    -- 1950-60 the Indianapolis 500 counted towards the championship.
    (r.grand_prix_id = 'indianapolis')            AS indy500,
    CASE d.type WHEN 'RACE_RESULT' THEN 'RACE' ELSE 'SPRINT' END AS session,
    d.position_display_order,
    d.position_number,                            -- NULL when not classified
    d.position_text,                              -- '1', 'DNF', 'DSQ', 'DNQ', ...
    d.driver_id,
    drv.name                                      AS driver_name,
    drv.abbreviation                              AS driver_abbreviation,
    d.constructor_id,
    d.engine_manufacturer_id,
    COALESCE(d.race_shared_car, false)            AS shared_car,
    COALESCE(d.race_fastest_lap, false)           AS fastest_lap,
    d.race_laps                                   AS laps_completed,
    -- Distance actually run vs. scheduled, for half-points rules.
    CASE d.type WHEN 'RACE_RESULT' THEN r.laps ELSE r.sprint_race_laps END AS session_laps,
    CASE d.type WHEN 'RACE_RESULT' THEN r.scheduled_laps ELSE r.sprint_race_scheduled_laps END
                                                  AS session_scheduled_laps,
    -- Points actually awarded at the time (NULL = none). Used to verify the engine.
    d.race_points                                 AS actual_points,
    gp.abbreviation                               AS grand_prix_code,  -- 'BRA', 'GBR', ...
    con.name                                      AS constructor_name,
    em.name                                       AS engine_manufacturer_name
FROM f1db.race_data d
JOIN f1db.race                r   ON r.id = d.race_id
JOIN f1db.grand_prix          gp  ON gp.id = r.grand_prix_id
JOIN f1db.driver              drv ON drv.id = d.driver_id
JOIN f1db.constructor         con ON con.id = d.constructor_id
JOIN f1db.engine_manufacturer em  ON em.id = d.engine_manufacturer_id
WHERE d.type IN ('RACE_RESULT', 'SPRINT_RACE_RESULT');

-- Real drivers' champion of each season (what actually happened).
CREATE VIEW alterf1.season_champions WITH (security_invoker = true) AS
SELECT
    s.year,
    s.driver_id,
    drv.name   AS driver_name,
    s.points
FROM f1db.season_driver_standing s
JOIN f1db.driver drv ON drv.id = s.driver_id
WHERE s.championship_won;

-- The app's read-only role (created by infra/f1db/load.sh) reads only these views.
-- The real final drivers' standings of each season (counted points, after dropped scores).
CREATE VIEW alterf1.season_driver_standings WITH (security_invoker = true) AS
SELECT
    s.year,
    s.position_display_order,
    s.position_number,
    s.position_text,
    s.driver_id,
    drv.name AS driver_name,
    s.points,
    s.championship_won
FROM f1db.season_driver_standing s
JOIN f1db.driver drv ON drv.id = s.driver_id;

-- The real final constructors' standings of each season (1958+; counted points, after dropped scores).
CREATE VIEW alterf1.season_constructor_standings WITH (security_invoker = true) AS
SELECT
    s.year,
    s.position_display_order,
    s.position_number,
    s.position_text,
    s.constructor_id,
    con.name AS constructor_name,
    s.engine_manufacturer_id,
    em.name  AS engine_manufacturer_name,
    s.points,
    s.championship_won
FROM f1db.season_constructor_standing s
JOIN f1db.constructor         con ON con.id = s.constructor_id
JOIN f1db.engine_manufacturer em  ON em.id = s.engine_manufacturer_id;

-- Seasons that have at least one race result. Cheap: no joins to drivers/constructors.
CREATE VIEW alterf1.seasons WITH (security_invoker = true) AS
SELECT s.year
FROM f1db.season s
WHERE EXISTS (
    SELECT 1 FROM f1db.race r JOIN f1db.race_data d ON d.race_id = r.id
    WHERE r.year = s.year AND d.type = 'RACE_RESULT');

-- Fastest-lap ranking of each Grand Prix (1 = fastest). When a scenario removes the driver
-- who set the fastest lap, the bonus passes to the next fastest (PLAN.md §2.2).
CREATE VIEW alterf1.season_fastest_laps WITH (security_invoker = true) AS
SELECT r.year, r.round, d.position_number AS rank, d.driver_id
FROM f1db.race_data d
JOIN f1db.race r ON r.id = d.race_id
WHERE d.type = 'FASTEST_LAP' AND d.position_number IS NOT NULL;

-- Every driver who entered at least one championship Grand Prix, with nationality and career totals.
CREATE VIEW alterf1.drivers WITH (security_invoker = true) AS
SELECT
    d.id,
    d.name,
    d.first_name,
    d.last_name,
    d.full_name,
    d.abbreviation,
    d.permanent_number,
    d.date_of_birth,
    d.date_of_death,
    d.place_of_birth,
    d.nationality_country_id,
    co.alpha2_code                  AS nationality_alpha2,
    co.name                         AS nationality_name,
    d.total_championship_wins       AS championships,
    d.total_race_starts             AS race_starts,
    d.total_race_wins               AS wins,
    d.total_podiums                 AS podiums,
    d.total_pole_positions          AS poles,
    d.total_fastest_laps            AS fastest_laps,
    d.total_championship_points     AS points,
    span.first_year,
    span.last_year
FROM f1db.driver d
LEFT JOIN f1db.country co ON co.id = d.nationality_country_id
JOIN (
    SELECT rd.driver_id, MIN(r.year) AS first_year, MAX(r.year) AS last_year
    FROM f1db.race_data rd
    JOIN f1db.race r ON r.id = rd.race_id
    WHERE rd.type = 'RACE_RESULT'
    GROUP BY rd.driver_id
) span ON span.driver_id = d.id;

-- Distinct (driver, season, constructor) entries ordered chronologically within each season.
CREATE VIEW alterf1.driver_seasons WITH (security_invoker = true) AS
SELECT
    rd.driver_id,
    r.year,
    rd.constructor_id,
    con.name        AS constructor_name,
    MIN(r.round)    AS first_round
FROM f1db.race_data rd
JOIN f1db.race        r   ON r.id = rd.race_id
JOIN f1db.constructor con ON con.id = rd.constructor_id
WHERE rd.type = 'RACE_RESULT'
GROUP BY rd.driver_id, r.year, rd.constructor_id, con.name;

-- Every circuit that has held at least one championship Grand Prix.
CREATE VIEW alterf1.circuits WITH (security_invoker = true) AS
SELECT
    cr.id,
    cr.name,
    cr.full_name,
    cr.previous_names,
    cr.type,
    cr.direction,
    cr.place_name,
    cr.country_id,
    co.alpha2_code   AS country_alpha2,
    co.name          AS country_name,
    cr.length,
    cr.turns,
    cr.total_races_held,
    span.first_year,
    span.last_year,
    latest.layout_id AS current_layout_id
FROM f1db.circuit cr
LEFT JOIN f1db.country co ON co.id = cr.country_id
JOIN (
    SELECT r.circuit_id, MIN(r.year) AS first_year, MAX(r.year) AS last_year
    FROM f1db.race r
    WHERE EXISTS (
        SELECT 1 FROM f1db.race_data d
        WHERE d.race_id = r.id AND d.type = 'RACE_RESULT'
    )
    GROUP BY r.circuit_id
) span ON span.circuit_id = cr.id
LEFT JOIN LATERAL (
    SELECT r.circuit_layout_id AS layout_id
    FROM f1db.race r
    WHERE r.circuit_id = cr.id
    ORDER BY r.year DESC, r.round DESC
    LIMIT 1
) latest ON true
WHERE cr.total_races_held >= 1;

-- Every circuit layout used by at least one held Grand Prix, with distinct years used and race count.
CREATE VIEW alterf1.circuit_layouts WITH (security_invoker = true) AS
SELECT
    cl.circuit_id,
    cl.id,
    cl.length,
    cl.turns,
    ARRAY_AGG(DISTINCT r.year ORDER BY r.year) AS years,
    COUNT(r.id)::integer                       AS race_count,
    MAX(r.year)                                AS last_year,
    MAX(r.year * 100 + r.round)                AS last_race_order
FROM f1db.circuit_layout cl
JOIN f1db.race r ON r.circuit_layout_id = cl.id
WHERE EXISTS (
    SELECT 1 FROM f1db.race_data d
    WHERE d.race_id = r.id AND d.type = 'RACE_RESULT'
)
GROUP BY cl.circuit_id, cl.id, cl.length, cl.turns;

-- One row per Grand Prix at a circuit, with its winner (first listed on 1950s shared wins, NULL if not run yet)
-- and any co-winners (other drivers with position_number = 1 in the same RACE_RESULT).
CREATE VIEW alterf1.circuit_races WITH (security_invoker = true) AS
SELECT
    r.circuit_id,
    r.id                                       AS race_id,
    r.year,
    r.round,
    r.grand_prix_id,
    gp.name                                    AS grand_prix_name,
    r.circuit_layout_id                        AS layout_id,
    w.driver_id                                AS winner_driver_id,
    w.driver_name                              AS winner_driver_name,
    COALESCE(co.driver_ids, ARRAY[]::text[])   AS co_winner_driver_ids,
    COALESCE(co.driver_names, ARRAY[]::text[]) AS co_winner_driver_names,
    w.constructor_id                           AS winner_constructor_id,
    w.constructor_name                         AS winner_constructor_name
FROM f1db.race r
JOIN f1db.grand_prix gp ON gp.id = r.grand_prix_id
LEFT JOIN LATERAL (
    SELECT d.driver_id, drv.name AS driver_name, d.constructor_id, con.name AS constructor_name
    FROM f1db.race_data d
    JOIN f1db.driver      drv ON drv.id = d.driver_id
    JOIN f1db.constructor con ON con.id = d.constructor_id
    WHERE d.race_id = r.id AND d.type = 'RACE_RESULT' AND d.position_number = 1
    ORDER BY d.position_display_order
    LIMIT 1
) w ON true
LEFT JOIN LATERAL (
    SELECT
        ARRAY_AGG(d.driver_id::text ORDER BY d.position_display_order) AS driver_ids,
        ARRAY_AGG(drv.name::text    ORDER BY d.position_display_order) AS driver_names
    FROM f1db.race_data d
    JOIN f1db.driver drv ON drv.id = d.driver_id
    WHERE w.driver_id IS NOT NULL
      AND d.race_id = r.id
      AND d.type = 'RACE_RESULT'
      AND d.position_number = 1
      AND d.driver_id <> w.driver_id
) co ON true;

-- All Grand Prix winner rows per circuit (includes both drivers of 1950s shared wins; count DISTINCT race_id for teams).
CREATE VIEW alterf1.circuit_winners WITH (security_invoker = true) AS
SELECT
    r.circuit_id,
    r.id             AS race_id,
    d.driver_id,
    drv.name         AS driver_name,
    d.constructor_id,
    con.name         AS constructor_name
FROM f1db.race r
JOIN f1db.race_data   d   ON d.race_id = r.id AND d.type = 'RACE_RESULT' AND d.position_number = 1
JOIN f1db.driver      drv ON drv.id = d.driver_id
JOIN f1db.constructor con ON con.id = d.constructor_id;

GRANT SELECT ON alterf1.season_race_results, alterf1.season_champions, alterf1.season_driver_standings,
    alterf1.season_constructor_standings, alterf1.seasons, alterf1.season_fastest_laps,
    alterf1.drivers, alterf1.driver_seasons, alterf1.circuits, alterf1.circuit_layouts,
    alterf1.circuit_races, alterf1.circuit_winners TO ${roUser};
