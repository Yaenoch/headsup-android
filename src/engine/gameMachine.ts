import {
  DEFAULT_GAME_CONFIG,
  type CardResult,
  type GameConfig,
  type GameEvent,
  type GameState,
  type GameSummary,
} from '../types';

/**
 * Pure Fisher-Yates shuffle. Does not mutate the input array.
 */
export function shuffleCards(
  cards: readonly string[],
  rng: () => number = Math.random,
): string[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const raw = rng() * (i + 1);
    const j = Math.min(i, Math.max(0, Math.floor(raw)));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

export function createInitialGameState(
  config: Partial<GameConfig> = {},
): GameState {
  const merged: GameConfig = { ...DEFAULT_GAME_CONFIG, ...config };
  const roundDurationMs = Math.max(0, merged.roundDurationSec * 1000);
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

export function gameReducer(state: GameState, event: GameEvent): GameState {
  switch (event.type) {
    case 'START_ROUND': {
      const config: GameConfig = { ...state.config, ...event.config };
      const queue = config.shuffle
        ? shuffleCards(event.cards, event.rng)
        : [...event.cards];
      const roundDurationMs = Math.max(0, config.roundDurationSec * 1000);
      const baseState: GameState = {
        phase: 'playing',
        deckId: event.deckId,
        deckTitle: event.deckTitle,
        queue,
        currentIndex: 0,
        currentCard: queue[0] ?? null,
        results: [],
        correctCount: 0,
        passCount: 0,
        countdownRemainingMs: 0,
        countdownRemainingSec: 0,
        timeRemainingMs: roundDurationMs,
        roundDurationMs,
        lastOutcome: null,
        lastOutcomeSeq: 0,
        config,
      };

      if (queue.length === 0) {
        return { ...baseState, phase: 'ended' };
      }

      if (config.countdownDurationSec > 0) {
        const countdownRemainingMs = config.countdownDurationSec * 1000;
        return {
          ...baseState,
          phase: 'countdown',
          countdownRemainingMs,
          countdownRemainingSec: Math.ceil(countdownRemainingMs / 1000),
        };
      }

      return baseState;
    }

    case 'TICK_COUNTDOWN': {
      if (
        state.phase !== 'countdown' ||
        !Number.isFinite(event.deltaMs) ||
        event.deltaMs <= 0
      ) {
        return state;
      }

      const countdownRemainingMs = Math.max(
        0,
        state.countdownRemainingMs - event.deltaMs,
      );
      const countdownRemainingSec = Math.ceil(countdownRemainingMs / 1000);

      return {
        ...state,
        countdownRemainingMs,
        countdownRemainingSec,
        phase: countdownRemainingMs === 0 ? 'playing' : 'countdown',
      };
    }

    case 'TICK_ROUND': {
      if (
        state.phase !== 'playing' ||
        !Number.isFinite(event.deltaMs) ||
        event.deltaMs <= 0
      ) {
        return state;
      }

      const timeRemainingMs = Math.max(0, state.timeRemainingMs - event.deltaMs);

      return {
        ...state,
        timeRemainingMs,
        phase: timeRemainingMs === 0 ? 'ended' : 'playing',
      };
    }

    case 'ANSWER': {
      if (state.phase !== 'playing' || state.currentCard === null) {
        return state;
      }

      const answeredAtMs =
        event.timestampMs ?? state.roundDurationMs - state.timeRemainingMs;
      const result: CardResult = {
        card: state.currentCard,
        outcome: event.outcome,
        answeredAtMs,
      };
      const results = [...state.results, result];
      const correctCount =
        event.outcome === 'correct'
          ? state.correctCount + 1
          : state.correctCount;
      const passCount =
        event.outcome === 'pass' ? state.passCount + 1 : state.passCount;
      const nextIndex = state.currentIndex + 1;
      const nextCard = state.queue[nextIndex] ?? null;

      return {
        ...state,
        phase: nextCard === null ? 'ended' : 'playing',
        currentIndex: nextIndex,
        currentCard: nextCard,
        results,
        correctCount,
        passCount,
        lastOutcome: event.outcome,
        lastOutcomeSeq: state.lastOutcomeSeq + 1,
      };
    }

    case 'PAUSE': {
      if (state.phase !== 'playing') {
        return state;
      }
      return { ...state, phase: 'paused' };
    }

    case 'RESUME': {
      if (state.phase !== 'paused') {
        return state;
      }
      return { ...state, phase: 'playing' };
    }

    case 'END_ROUND': {
      if (
        state.phase === 'countdown' ||
        state.phase === 'playing' ||
        state.phase === 'paused'
      ) {
        return { ...state, phase: 'ended' };
      }
      return state;
    }

    case 'RESET': {
      return createInitialGameState(state.config);
    }
  }
}

export function getGameSummary(state: GameState): GameSummary {
  const totalAnswered = state.correctCount + state.passCount;
  return {
    deckId: state.deckId,
    deckTitle: state.deckTitle,
    score: state.correctCount,
    passed: state.passCount,
    totalAnswered,
    results: state.results.map((entry) => ({ ...entry })),
    accuracy: totalAnswered > 0 ? state.correctCount / totalAnswered : 0,
    durationMs: Math.max(0, state.roundDurationMs - state.timeRemainingMs),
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
