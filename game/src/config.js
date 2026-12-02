// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area showing the whole circuit at once, so the track reads in a single screenshot; the
// renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** Cars in the race: the player plus three rivals. */
export const RACERS = 4;

/** Half the asphalt width, in pixels. */
export const TRACK_HALF = 46;

/** Pixels per second at the speedometer's top end; display km/h = speed * KMH. */
export const KMH = 0.36;

export const CAR = {
  length: 34,
  width: 18,
  accel: 430,
  brake: 760,
  reverseMax: 130,
  topSpeed: 540,
  grip: 3.1,
  offTrackGrip: 0.55,
  offTrackTop: 0.45,
};

/** Boost pads sit on the straights: sample-index ranges along the centreline. */
export const BOOST_PADS = [
  { from: 0.08, to: 0.11 },
  { from: 0.52, to: 0.55 },
];
export const BOOST_FORCE = 620;
export const BOOST_TIME = 0.9;

export const PALETTE = {
  grass: '#2e5d33',
  grassDark: '#274f2c',
  grassLight: '#35703a',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  kerbRed: '#d8443c',
  kerbWhite: '#f2ede2',
  line: '#e8e4d8',
  player: '#ff7a1a',
  playerDark: '#c85a08',
  rivals: ['#19b8c4', '#8b5cf6', '#a3c614'],
  rivalsDark: ['#0e7d87', '#5b34b3', '#748d0c'],
  boost: '#39d5ff',
  panel: '#171b22',
  text: '#f4f1e8',
  muted: '#9aa3ad',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'ember-ridge-gp.best-lap';
