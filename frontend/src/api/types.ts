export type ChampionshipMode = 'drivers' | 'constructors'

export type BuiltinSystemId = '1950' | '1961' | '1991' | '2003' | '2010'
export type SystemId = BuiltinSystemId | 'custom'
export type MultiplierPreset = 'historical' | 'pure' | 'all'
export type CustomSprintMode = 'none' | '321' | '8'

export interface SeasonChampionSummary {
  driverId: string
  driverName: string
}

export interface SeasonSummary {
  year: number
  champion: SeasonChampionSummary | null
}

export interface ScoringSystem {
  id: BuiltinSystemId
  firstSeason: number
  lastSeason: number | null
  racePoints: number[]
}

export interface CustomSystemConfig {
  racePoints: number[]
  fastestLap: boolean
  sprint: CustomSprintMode
  bestResults: number | null
}

export interface ScenarioPayload {
  excludedDrivers: string[]
  skippedRounds: number[]
  sprints: boolean
  fastestLap: boolean
  preset: MultiplierPreset
  custom: CustomSystemConfig | null
}

export interface FastestLapRule {
  points: number
  maxPosition: number | null
}

export type BestResultsRule =
  | { type: 'all' }
  | { type: 'season'; count: number }
  | { type: 'halves'; firstHalfRaces: number; firstCount: number; secondCount: number }

export interface RulesSummary {
  racePoints: number[]
  sprintPoints: number[]
  fastestLap: FastestLapRule | null
  bestResults: BestResultsRule
}

export interface RaceSummary {
  round: number
  grandPrixId: string
  circuitId: string
  circuitLayoutId: string
  code: string
  date: string
  sprint: boolean
  skipped: boolean
}

export type RaceInfo = RaceSummary

export interface EntrantSummary {
  driverId: string
  driverName: string
  driverCode: string
  constructorId: string
  constructorName: string
  engineManufacturerId?: string | null
  excluded: boolean
}

export interface ChampionSummary {
  driverId: string
  driverName: string
  points: number
}

export interface StandingRow {
  position: number
  realPosition: number | null
  positionChange: number | null
  driverId: string
  driverName: string
  driverCode: string
  constructorId: string
  constructorName: string
  points: number
  realPoints: number | null
  wins: number
  podiums: number
  results: string[]
}

export interface StandingsResponse {
  season: number
  system: string
  realSystem: string | null
  preset: string
  scenario: ScenarioPayload
  rules: RulesSummary
  races: RaceSummary[]
  entrants: EntrantSummary[]
  champion: ChampionSummary | null
  realChampion: ChampionSummary | null
  championChanged: boolean
  /** Why points may look unusual this season (PLAN.md §7); empty when nothing applies. */
  notes: SeasonNote[]
  standings: StandingRow[]
}

export type SeasonNote =
  | 'half-points'
  | 'double-points'
  | 'shared-points'
  | 'sprint-assumed'
  | 'best-scaled'
  | 'ineligible'

export interface HighlightAlternative {
  system: string
  champion: ChampionSummary
  championConstructorId: string
  /** Where the real champion finishes under this system. */
  realChampionPosition: number
  realChampionPoints: number
}

/** A season whose champion changes under another points system (home page card). */
export interface Highlight {
  season: number
  realSystem: string
  realChampion: ChampionSummary
  realChampionConstructorId: string | null
  alternatives: HighlightAlternative[]
}

export interface CompareSystemSummary {
  id: string
  champion: ChampionSummary | null
  championChanged: boolean
}

export interface CompareCell {
  position: number
  points: number
}

export interface CompareDriverRow {
  driverId: string
  driverName: string
  driverCode: string
  constructorId: string
  constructorName: string
  realPosition: number | null
  cells: Partial<Record<string, CompareCell>>
}

export interface CompareResponse {
  season: number
  realSystem: string | null
  systems: CompareSystemSummary[]
  drivers: CompareDriverRow[]
}

export interface ProgressionRace {
  round: number
  code: string
  sprint: boolean
}

export interface ProgressionDriver {
  driverId: string
  driverName: string
  driverCode: string
  constructorId: string
  position: number
  points: number[]
}

export interface ClinchInfo {
  round: number
  code: string
  driverId: string
}

export interface ProgressionResponse {
  season: number
  system: string
  races: ProgressionRace[]
  drivers: ProgressionDriver[]
  clinch: ClinchInfo | null
}

// ---- constructors' championship (mirrors drivers' shapes) ----

export interface ConstructorChampionSummary {
  teamId: string
  constructorId: string
  engineManufacturerId: string
  teamName: string
  points: number
}

export interface ConstructorRulesSummary {
  bestCarOnly: boolean
  bestResults: BestResultsRule
}

export interface ConstructorStandingRow {
  position: number
  realPosition: number | null
  positionChange: number | null
  teamId: string
  constructorId: string
  engineManufacturerId: string
  teamName: string
  points: number
  realPoints: number | null
  wins: number
  podiums: number
  results: string[]
}

export interface ConstructorStandingsResponse {
  season: number
  system: string
  realSystem: string | null
  preset: string
  alternative: boolean
  scenario: ScenarioPayload
  rules: RulesSummary
  constructorRules: ConstructorRulesSummary
  races: RaceSummary[]
  entrants: EntrantSummary[]
  champion: ConstructorChampionSummary | null
  realChampion: ConstructorChampionSummary | null
  championChanged: boolean
  notes: SeasonNote[]
  standings: ConstructorStandingRow[]
}

export interface ConstructorCompareSystemSummary {
  id: string
  champion: ConstructorChampionSummary | null
  championChanged: boolean
}

export interface ConstructorCompareTeamRow {
  teamId: string
  constructorId: string
  engineManufacturerId: string
  teamName: string
  realPosition: number | null
  cells: Partial<Record<string, CompareCell>>
}

export interface ConstructorCompareResponse {
  season: number
  realSystem: string | null
  alternative: boolean
  systems: ConstructorCompareSystemSummary[]
  teams: ConstructorCompareTeamRow[]
}

export interface ProgressionTeam {
  teamId: string
  constructorId: string
  engineManufacturerId: string
  teamName: string
  position: number
  points: number[]
}

export interface ConstructorClinchInfo {
  round: number
  code: string
  teamId: string
}

export interface ConstructorProgressionResponse {
  season: number
  system: string
  alternative: boolean
  races: ProgressionRace[]
  teams: ProgressionTeam[]
  clinch: ConstructorClinchInfo | null
}

// ---- drivers & circuits (Dilim 7) ----

export interface DriverListItem {
  id: string
  name: string
  lastName: string
  abbreviation: string | null
  nationalityCountryId: string | null
  nationalityAlpha2: string | null
  firstYear: number
  lastYear: number
  championships: number
}

export type DriverSummary = DriverListItem

export interface DriverCareerStats {
  championships: number
  raceStarts: number
  wins: number
  podiums: number
  poles: number
  fastestLaps: number
  points: number
}

export interface DriverSeasonConstructor {
  id: string
  name: string
}

export interface DriverSeasonEntry {
  year: number
  constructors: DriverSeasonConstructor[]
}

export interface DriverSystemChampionship {
  /** Backend ScoringSystem enum name (S1950..S2010) or plain id (1950..2010). */
  system: string
  count: number
  years: number[]
}

export interface DriverProfileResponse {
  id: string
  name: string
  firstName: string
  lastName: string
  fullName: string
  abbreviation: string | null
  permanentNumber: string | null
  dateOfBirth: string | null
  dateOfDeath: string | null
  placeOfBirth: string | null
  nationalityCountryId: string | null
  nationalityAlpha2: string | null
  nationalityName: string | null
  career: DriverCareerStats
  seasons: DriverSeasonEntry[]
  realChampionshipYears: number[]
  championshipsBySystem: DriverSystemChampionship[]
}

export type CircuitType = 'RACE' | 'ROAD' | 'STREET'
export type CircuitDirection = 'CLOCKWISE' | 'ANTI_CLOCKWISE'

export interface CircuitListItem {
  id: string
  name: string
  placeName: string | null
  countryId: string | null
  countryAlpha2: string | null
  type: CircuitType | string | null
  totalRacesHeld: number
  firstYear: number
  lastYear: number
  layoutId: string | null
}

export interface CircuitLayoutSummary {
  id: string
  length: number | null
  turns: number | null
  years: number[]
  raceCount: number
}

export interface CircuitLayoutsManifest {
  f1dbVersion: string
  viewBox: string
  strokeWidth: number
  viewBoxes?: Record<string, string>
  layouts: Record<string, string>
}

export interface CircuitRaceWinner {
  driverId: string
  driverName: string
}

export interface CircuitRaceConstructor {
  id: string
  name: string
}

export interface CircuitRaceEntry {
  year: number
  round: number
  grandPrixId: string
  grandPrixName: string
  layoutId: string | null
  winner: CircuitRaceWinner | null
  coWinners: CircuitRaceWinner[]
  winnerConstructor: CircuitRaceConstructor | null
}

export interface CircuitTopDriver {
  driverId: string
  driverName: string
  wins: number
}

export interface CircuitTopConstructor {
  id: string
  name: string
  wins: number
}

export interface CircuitDetailResponse {
  id: string
  name: string
  fullName: string
  previousNames: string | null
  type: CircuitType | string | null
  direction: CircuitDirection | string | null
  placeName: string | null
  countryId: string | null
  countryAlpha2: string | null
  countryName: string | null
  length: number | null
  turns: number | null
  totalRacesHeld: number
  currentLayoutId: string | null
  layouts: CircuitLayoutSummary[]
  races: CircuitRaceEntry[]
  topDrivers: CircuitTopDriver[]
  topConstructors: CircuitTopConstructor[]
}

export interface ProblemDetail {
  title?: string
  status?: number
  detail?: string
  field?: string
}
