/**
 * FROZEN SHARED CONTRACTS (T1)
 *
 * Strict boundary rules:
 * - Zero runtime imports (no React, DOM, Capacitor, or feature imports).
 * - T2 (src/engine/), T3 (src/data/), and T4 (src/components/) MUST NOT edit this file.
 */

/* -------------------------------------------------------------------------- */
/*                               Decks & Cards                                */
/* -------------------------------------------------------------------------- */

export type DeckCategory =
  | 'movies'
  | 'animals'
  | 'tech'
  | 'charades'
  | 'food'
  | 'travel'
  | 'custom'
  | (string & {});

export interface Deck {
  id: string;
  title: string;
  description: string;
  category: DeckCategory;
  /** CSS hex or Tailwind-compatible color value for deck theming. */
  accentColor: string;
  /** Emoji or short icon token rendered on the deck card. */
  icon: string;
  cards: string[];
  isCustom: boolean;
  updatedAt?: number;
}

export interface CreateDeckInput {
  title: string;
  description?: string;
  category?: DeckCategory;
  accentColor?: string;
  icon?: string;
  cards: string[];
}

export interface UpdateDeckInput {
  title?: string;
  description?: string;
  category?: DeckCategory;
  accentColor?: string;
  icon?: string;
  cards?: string[];
}

export interface DeckStore {
  listDecks(storage?: Storage | null): Deck[];
  getDeck(id: string, storage?: Storage | null): Deck | undefined;
  createCustomDeck(input: CreateDeckInput, storage?: Storage | null): Deck;
  updateCustomDeck(
    id: string,
    input: UpdateDeckInput,
    storage?: Storage | null,
  ): Deck | undefined;
  deleteCustomDeck(id: string, storage?: Storage | null): boolean;
}

/* -------------------------------------------------------------------------- */
/*                             Game State Machine                             */
/* -------------------------------------------------------------------------- */

export type GamePhase = 'idle' | 'countdown' | 'playing' | 'paused' | 'ended';

export type CardOutcome = 'correct' | 'pass';

export interface CardResult {
  card: string;
  outcome: CardOutcome;
  /** Elapsed ms inside the round when the card was answered. */
  answeredAtMs: number;
}

export type ControlsMode = 'tilt' | 'tap';

export interface GameConfig {
  roundDurationSec: number;
  countdownDurationSec: number;
  shuffle: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  controlsMode: ControlsMode;
}

export const ROUND_DURATION_OPTIONS = [30, 60, 90, 120] as const;

export const DEFAULT_GAME_CONFIG: Readonly<GameConfig> = Object.freeze({
  roundDurationSec: 60,
  countdownDurationSec: 3,
  shuffle: true,
  soundEnabled: true,
  hapticsEnabled: true,
  controlsMode: 'tilt',
});

export interface GameState {
  phase: GamePhase;
  deckId: string | null;
  deckTitle: string;
  queue: string[];
  currentIndex: number;
  currentCard: string | null;
  results: CardResult[];
  correctCount: number;
  passCount: number;
  countdownRemainingMs: number;
  countdownRemainingSec: number;
  timeRemainingMs: number;
  roundDurationMs: number;
  lastOutcome: CardOutcome | null;
  /** Monotonically increments on every answered card so UI flashes re-trigger cleanly. */
  lastOutcomeSeq: number;
  config: GameConfig;
}

export type GameEvent =
  | {
      type: 'START_ROUND';
      deckId: string;
      deckTitle: string;
      cards: readonly string[];
      config?: Partial<GameConfig>;
      rng?: () => number;
    }
  | { type: 'TICK_COUNTDOWN'; deltaMs: number }
  | { type: 'TICK_ROUND'; deltaMs: number }
  | { type: 'ANSWER'; outcome: CardOutcome; timestampMs?: number }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'END_ROUND' }
  | { type: 'RESET' };

export interface GameSummary {
  deckId: string | null;
  deckTitle: string;
  score: number;
  passed: number;
  totalAnswered: number;
  results: CardResult[];
  /** Ratio in [0, 1]; 0 when totalAnswered is 0. */
  accuracy: number;
  durationMs: number;
}

/* -------------------------------------------------------------------------- */
/*                           Tilt-Hysteresis Logic                            */
/* -------------------------------------------------------------------------- */

export interface OrientationSample {
  /** Front-to-back tilt angle in degrees (-180..180). */
  beta: number;
  /** Left-to-right tilt angle in degrees (-90..90). */
  gamma: number;
  /** Optional compass heading in degrees (0..360). */
  alpha?: number;
  /** Sample timestamp in milliseconds. */
  timestampMs: number;
}

export type TiltZone = 'neutral' | 'correct' | 'pass';

export interface TiltConfig {
  /** Primary tilt axis for forehead-mounted landscape play. */
  axis: 'beta' | 'gamma';
  /** Degrees from neutral required to trigger 'correct' (tilting screen down). */
  correctThresholdDeg: number;
  /** Degrees from neutral required to trigger 'pass' (tilting screen up). */
  passThresholdDeg: number;
  /** Degrees within neutral required to re-arm after triggering (hysteresis band). */
  neutralResetDeg: number;
  /** Neutral resting angle in degrees (e.g. 0 for gamma, 90 for beta). */
  neutralAngleDeg: number;
  /** Sign inversion for opposite landscape orientation. */
  invert: boolean;
  /** Continuous duration (ms) a tilt must stay past threshold before firing. */
  holdDurationMs: number;
  /** Minimum cooldown (ms) after a trigger before another action can fire. */
  cooldownMs: number;
}

export const DEFAULT_TILT_CONFIG: Readonly<TiltConfig> = Object.freeze({
  axis: 'gamma',
  correctThresholdDeg: 35,
  passThresholdDeg: 35,
  neutralResetDeg: 15,
  neutralAngleDeg: 0,
  invert: false,
  holdDurationMs: 120,
  cooldownMs: 350,
});

export interface TiltState {
  armed: boolean;
  zone: TiltZone;
  pendingZone: Exclude<TiltZone, 'neutral'> | null;
  pendingSinceMs: number | null;
  lastTriggerAtMs: number | null;
  lastAction: CardOutcome | null;
}

export interface TiltStepResult {
  state: TiltState;
  action: CardOutcome | null;
}

/* -------------------------------------------------------------------------- */
/*                                 Audio SFX                                  */
/* -------------------------------------------------------------------------- */

export type SoundEffect =
  | 'countdownTick'
  | 'roundStart'
  | 'correct'
  | 'pass'
  | 'tickUrgent'
  | 'roundEnd'
  | 'buttonTap';

export interface SoundPlayer {
  play(effect: SoundEffect): void;
  unlock(): Promise<void>;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

/* -------------------------------------------------------------------------- */
/*                            UI & Device Wrappers                            */
/* -------------------------------------------------------------------------- */

export type ScreenMode =
  | 'home'
  | 'deck-editor'
  | 'countdown'
  | 'playing'
  | 'summary';

export type HapticStyle = 'correct' | 'pass' | 'countdown' | 'roundEnd' | 'tap';

export interface MotionSubscription {
  stop: () => Promise<void>;
}
