# AlterF1

[![CI](https://github.com/MSheker20/AlterF1/actions/workflows/ci.yml/badge.svg)](https://github.com/MSheker20/AlterF1/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Data: F1DB CC BY 4.0](https://img.shields.io/badge/data-F1DB%20CC%20BY%204.0-lightgrey.svg)](https://github.com/f1db/f1db)

**Who would have won the 2021 title without Max Verstappen?** AlterF1 takes any driver out of any
Formula 1 season since 1950, scores it again under that year's rules and shows the new champion. It
can also replay every season under five historical points systems.

![Home page: the 2008 season recalculated under 1991 rules](docs/home.png)

## What changes

| Season | Real champion | Under another system |
| --- | --- | --- |
| 1964 | John Surtees (40) | Graham Hill under 1991, 2003 and 2010 rules |
| 1986 | Alain Prost (72) | Nigel Mansell under 1950 rules |
| 1988 | Ayrton Senna (90) | Alain Prost under every other system (112 with 1991 rules) |
| 2008 | Lewis Hamilton (98) | Felipe Massa under 1950, 1961 and 1991 rules |
| 2016 | Nico Rosberg (385) | Lewis Hamilton under 1950, 1961 and 1991 rules |

The home page puts both changes in one panel: pick a season, switch between the five points systems
(each shows its own champion) and remove any driver. The same rules and drivers carry over to the
full standings and to the scenario screen, where races and bonus points can change too. Below it, a
strip runs from 1950 to today and marks every season whose champion changes under another points
system; pick one to see who wins instead.

![The 2008 season under 1991 rules: Massa instead of Hamilton](docs/season-2008.png)

## Features

- **Season pages:** every season opens under the rules really used that year. The title is the
  control: in "The [2008] season, under [1991] rules", the year and the points system are selects.
  The real champion and the champion under the chosen rules sit side by side above the standings.
- **Five points systems:** `1950`, `1961`, `1991`, `2003` and `2010`. Inside its own era each system
  applies that season's exact rules (best-N results, split seasons, shared drives, fastest lap,
  sprints). Outside its era it applies its standard rules, with best-N scaled to the season length.
- **Drivers' and constructors' championships.** Teams are chassis + engine, as in the real
  championship (Cooper-Climax and Cooper-Maserati are separate). Constructors' rules follow the
  points system: only the best-placed car scores from 1958 to 1978, all cars from 1979. Seasons
  before 1958 show an alternative constructors' championship.
- **Scenarios:** remove drivers or races, turn sprint and fastest-lap points on or off, choose how
  half and double points apply, or build your own points system. Everything is in the URL, so any
  scenario can be shared.
- **Compare and progression:** a matrix of every system side by side, and a points-by-round chart
  that marks the race where the title was decided.
- **Driver profiles:** career totals, teams by season and how many titles the driver would have won
  under each system (Ayrton Senna: 3 under the 1961 rules, 2 under every other system).
- **Circuit pages:** facts, every Grand Prix winner (shared 1950s wins included), most successful
  drivers and teams, and the history of layouts, drawn from F1DB's circuit maps in the site's colours.
- **Search:** a header search box finds any driver or circuit; driver names and race codes across
  the site link to their pages.
- **English and Turkish** (`/` and `/tr`), with a preview image for every shared season link:

  ![Share image for 1988 under 1991 rules](docs/og-1988.png)

- **Accessible:** it works by keyboard and screen reader, and text meets WCAG AA contrast. Animations
  stop when the system asks for reduced motion.
- **Tested against history:** under its own era's system, every season reproduces the real
  drivers' standings (1950–today) and the real constructors' champion (1958–today).

## Stack

| Part | Technology |
| --- | --- |
| Backend | Java 26, Spring Boot 4.2 |
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS 4, Recharts, Motion, Geist fonts |
| Database | PostgreSQL 18 with the [F1DB](https://github.com/f1db/f1db) dump |
| Tests | JUnit 5 + Testcontainers, Vitest + Testing Library, Playwright |
| Local run | Docker Compose |

```text
.
├── backend/              # Spring Boot API and scoring engine
├── frontend/             # React + Vite web app
├── infra/                # Docker Compose (dev and production), F1DB loader, deploy scripts
├── docs/                 # README images
└── .github/workflows/    # CI, deploy and the weekly F1DB update
```

## Run locally

1. Create the environment file and set two local passwords:

   ```bash
   cp infra/.env.example infra/.env
   ```

   In `infra/.env`, replace `POSTGRES_PASSWORD=change-me` (owner role) and
   `ALTERF1_RO_PASSWORD=change-me-too` (read-only role used by the backend).

2. Start everything:

   ```bash
   docker compose -f infra/docker-compose.yml up --build
   ```

3. Open http://localhost:5173 (English) or http://localhost:5173/tr (Turkish).
   API health: http://localhost:8080/api/v1/health

### Develop without building images

```bash
cd backend && ./mvnw spring-boot:run      # API on :8080 (needs Postgres from compose)
cd frontend && npm ci && npm run dev      # web app on :5173
```

### Tests

```bash
cd backend && ./mvnw test      # unit tests, no Docker
cd backend && ./mvnw verify    # plus *IT tests against the real F1DB dump (needs Docker)
cd frontend && npm test        # component and unit tests
cd frontend && npx playwright install chromium && npm run e2e   # needs the compose stack running
```

Set `E2E_BASE_URL` to run the end-to-end suite against another URL (default `http://localhost:5173`).

## Deploy

Production runs `infra/docker-compose.prod.yml`: Caddy (HTTPS, the built frontend, link-preview
routing), the backend, the F1DB loader and PostgreSQL. The database can run on the same machine or
on managed PostgreSQL. The `Deploy` workflow builds the images, pushes them to GHCR and restarts the
server's stack after CI passes on `main`. Server setup for any Ubuntu VPS or for Azure for Students
is in [infra/deploy/README.md](infra/deploy/README.md).

## API

| Endpoint | Description |
| --- | --- |
| `GET /api/v1/seasons` | Seasons and their real champions |
| `GET /api/v1/systems` | The five points systems and their rules |
| `GET /api/v1/highlights` | Seasons where another system crowns a different champion |
| `GET /api/v1/seasons/{year}/standings` | Drivers' standings, races, headline and scoring notes |
| `GET /api/v1/seasons/{year}/compare` | Drivers ranked under every system |
| `GET /api/v1/seasons/{year}/progression` | Drivers' points by round and the deciding race |
| `GET /api/v1/seasons/{year}/constructors` | Constructors' standings (same shape, plus team rules) |
| `GET /api/v1/seasons/{year}/constructors/compare` | Constructors ranked under every system |
| `GET /api/v1/seasons/{year}/constructors/progression` | Constructors' points by round |
| `GET /api/v1/drivers` | Every driver who started a Grand Prix (search and index) |
| `GET /api/v1/drivers/{id}` | Driver profile with titles under every system |
| `GET /api/v1/circuits` | Every circuit that held a Grand Prix |
| `GET /api/v1/circuits/{id}` | Circuit facts, winners, top drivers and teams, layouts |
| `GET /og/season/{year}.png` | Preview image for a shared season |

Driver and circuit ids are F1DB ids (`ayrton-senna`, `monza`). The standings query parameters
below apply to the season endpoints: `system`, `preset` (`historical` \| `pure` \| `all`), `exclude`, `skip`,
`sprint`, `fl`, and for a custom system `custom`, `customFl`, `customSprint`, `customBest`.
Errors use RFC 9457 Problem Details (`application/problem+json`).

## Data

The pinned F1DB release and its SHA-256 checksum are in `infra/f1db/f1db.env`. On
`docker compose up`, the one-shot `f1db-loader` service downloads the PostgreSQL dump, checks it
against the checksum, caches it and loads it into the `f1db` schema (skipped if that version is
already loaded). To upgrade, change `F1DB_VERSION` and `F1DB_SHA256`, then refresh the circuit
drawings:

```bash
node infra/f1db/sync-circuit-layouts.mjs
```

The `F1DB update` workflow does all of this every Monday: when a new release is out it pins it,
refreshes the drawings and opens a pull request, and CI runs the historical-accuracy tests against
the new data before anyone merges.

The backend reads through the read-only `alterf1_ro` role; Flyway uses the owner role to manage
the `alterf1` schema of views.

## License and attribution

The code is released under the [MIT License](LICENSE).

Race and championship data and the circuit layout drawings come from
[F1DB](https://github.com/f1db/f1db), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They are not covered by the MIT
License. The drawings are reduced to their path data (`frontend/public/circuits/layouts.json`,
generated by `infra/f1db/sync-circuit-layouts.mjs`) and recoloured to match the site.

The interface uses the [Geist and Geist Mono](https://github.com/vercel/geist-font) fonts,
self-hosted through Fontsource. The logo lettering is drawn from
[Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) and stored as outlines. All three fonts are
licensed under the [SIL Open Font License 1.1](https://openfontlicense.org).

AlterF1 is an unofficial fan project and is not associated in any way with the Formula 1 group of
companies. F1, FORMULA ONE, FORMULA 1, FIA FORMULA ONE WORLD CHAMPIONSHIP, GRAND PRIX and related
marks are trademarks of their respective owners.
