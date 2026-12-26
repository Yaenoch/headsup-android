/**
 * STUB BARREL (T1) — Implemented in T2 (branch: feat/game-engine).
 *
 * Strict boundary rules:
 * - Zero React, DOM, timer, or Capacitor imports.
 * - Import shared contracts exclusively from ../types.
 */

import {
  DEFAULT_GAME_CONFIG,
  type GameConfig,
  type GameEvent,
  type GameState,
  type GameSummary,
  type OrientationSample,
  type TiltConfig,
  type TiltState,
  type TiltStepResult,
} from '../types';

export function shuffleCards(
  cards: readonly string[],
  _rng: () => number = Math.random,
): string[] {
  return [...cards];
}

export function createInitialGameState(
  config: Partial<GameConfig> = {},
): GameState {
  const merged: GameConfig = { ...DEFAULT_GAME_CONFIG, ...config };
  const roundDurationMs = merged.roundDurationSec * 1000;
  return {
    phase: 'idle',
    deckId: null,
    deckTitle: '',
    queue: [],
    currentIndex: 0,
    currentCard: null,
    results: [],
    correctCount: 0,
    passCount: 0,
    countdownRemainingMs: 0,
    countdownRemainingSec: 0,
    timeRemainingMs: roundDurationMs,
    roundDurationMs,
    lastOutcome: null,
    lastOutcomeSeq: 0,
    config: merged,
  };
}

export function gameReducer(state: GameState, _event: GameEvent): GameState {
  return state;
}

export function getGameSummary(state: GameState): GameSummary {
  const totalAnswered = state.correctCount + state.passCount;
  return {
    deckId: state.deckId,
    deckTitle: state.deckTitle,
    score: state.correctCount,
    passed: state.passCount,
    totalAnswered,
    results: [...state.results],
    accuracy: totalAnswered > 0 ? state.correctCount / totalAnswered : 0,
    durationMs: state.roundDurationMs - state.timeRemainingMs,
  };
}

export function formatTimeRemaining(timeRemainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(timeRemainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0
    ? `${mins}:${secs.toString().padStart(2, '0')}`
    : `${secs}`;
}

export function createInitialTiltState(): TiltState {
  return {
    armed: true,
    zone: 'neutral',
    pendingZone: null,
    pendingSinceMs: null,
    lastTriggerAtMs: null,
    lastAction: null,
  };
}

export function normalizeTiltAngle(
  angleDeg: number,
  neutralAngleDeg: number,
): number {
  let delta = angleDeg - neutralAngleDeg;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return delta;
}

export function stepTiltDetector(
  state: TiltState,
  _sample: OrientationSample,
  _config?: Partial<TiltConfig>,
): TiltStepResult {
  return { state, action: null };
}
