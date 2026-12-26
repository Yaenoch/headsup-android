import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_CONFIG } from '../types';
import {
  createInitialGameState,
  formatTimeRemaining,
  gameReducer,
  getGameSummary,
  shuffleCards,
} from './index';

describe('shuffleCards', () => {
  it('does not mutate the input array', () => {
    const input = ['A', 'B', 'C', 'D', 'E'];
    const snapshot = [...input];
    const result = shuffleCards(input, () => 0.1);
    expect(input).toEqual(snapshot);
    expect(result).not.toBe(input);
    expect(result).toHaveLength(input.length);
    expect([...result].sort()).toEqual([...input].sort());
  });

  it('produces deterministic output with an injectable RNG', () => {
    const sequence = [0.2, 0.9, 0.0, 0.5];
    let idx = 0;
    const makeRng = () => {
      idx = 0;
      return () => sequence[idx++ % sequence.length];
    };

    const cards = ['One', 'Two', 'Three', 'Four', 'Five'];
    const first = shuffleCards(cards, makeRng());
    const second = shuffleCards(cards, makeRng());
    expect(first).toEqual(second);
    expect(first).not.toEqual(cards);
  });

  it('handles empty, single-item, and boundary RNG values', () => {
    expect(shuffleCards([])).toEqual([]);
    expect(shuffleCards(['Solo'])).toEqual(['Solo']);
    // Even if RNG returns 1.0 or negative, indices are clamped safely.
    expect(shuffleCards(['A', 'B', 'C'], () => 1)).toEqual(['A', 'B', 'C']);
    expect(shuffleCards(['A', 'B', 'C'], () => -0.5)).toEqual(['B', 'C', 'A']);
  });
});

describe('createInitialGameState', () => {
  it('uses DEFAULT_GAME_CONFIG when called with no arguments', () => {
    const state = createInitialGameState();
    expect(state.phase).toBe('idle');
    expect(state.deckId).toBeNull();
    expect(state.deckTitle).toBe('');
    expect(state.queue).toEqual([]);
    expect(state.currentIndex).toBe(0);
    expect(state.currentCard).toBeNull();
    expect(state.results).toEqual([]);
    expect(state.correctCount).toBe(0);
    expect(state.passCount).toBe(0);
    expect(state.countdownRemainingMs).toBe(0);
    expect(state.countdownRemainingSec).toBe(0);
    expect(state.roundDurationMs).toBe(
      DEFAULT_GAME_CONFIG.roundDurationSec * 1000,
    );
    expect(state.timeRemainingMs).toBe(state.roundDurationMs);
    expect(state.lastOutcome).toBeNull();
    expect(state.lastOutcomeSeq).toBe(0);
    expect(state.config).toEqual(DEFAULT_GAME_CONFIG);
  });

  it('merges partial config overrides and derives durations', () => {
    const state = createInitialGameState({
      roundDurationSec: 90,
      controlsMode: 'tap',
    });
    expect(state.config.roundDurationSec).toBe(90);
    expect(state.config.controlsMode).toBe('tap');
    expect(state.config.countdownDurationSec).toBe(
      DEFAULT_GAME_CONFIG.countdownDurationSec,
    );
    expect(state.roundDurationMs).toBe(90_000);
    expect(state.timeRemainingMs).toBe(90_000);
  });
});

describe('gameReducer', () => {
  it('runs a full round lifecycle from idle through countdown, playing, and ended', () => {
    let state = createInitialGameState({
      roundDurationSec: 30,
      countdownDurationSec: 3,
      shuffle: false,
    });

    // START_ROUND enters countdown
    state = gameReducer(state, {
      type: 'START_ROUND',
      deckId: 'animals',
      deckTitle: 'Animals',
      cards: ['Lion', 'Eagle', 'Shark'],
    });
    expect(state.phase).toBe('countdown');
    expect(state.deckId).toBe('animals');
    expect(state.deckTitle).toBe('Animals');
    expect(state.queue).toEqual(['Lion', 'Eagle', 'Shark']);
    expect(state.currentCard).toBe('Lion');
    expect(state.countdownRemainingMs).toBe(3000);
    expect(state.countdownRemainingSec).toBe(3);

    // TICK_COUNTDOWN advances and transitions to playing at 0
    state = gameReducer(state, { type: 'TICK_COUNTDOWN', deltaMs: 1200 });
    expect(state.phase).toBe('countdown');
    expect(state.countdownRemainingMs).toBe(1800);
    expect(state.countdownRemainingSec).toBe(2);

    state = gameReducer(state, { type: 'TICK_COUNTDOWN', deltaMs: 5000 });
    expect(state.phase).toBe('playing');
    expect(state.countdownRemainingMs).toBe(0);
    expect(state.countdownRemainingSec).toBe(0);

    // TICK_ROUND during playing decrements timer
    state = gameReducer(state, { type: 'TICK_ROUND', deltaMs: 2500 });
    expect(state.timeRemainingMs).toBe(27_500);

    // Answer cards and verify lastOutcomeSeq monotonicity
    state = gameReducer(state, { type: 'ANSWER', outcome: 'correct' });
    expect(state.correctCount).toBe(1);
    expect(state.passCount).toBe(0);
    expect(state.lastOutcome).toBe('correct');
    expect(state.lastOutcomeSeq).toBe(1);
    expect(state.currentIndex).toBe(1);
    expect(state.currentCard).toBe('Eagle');
    expect(state.results[0]).toEqual({
      card: 'Lion',
      outcome: 'correct',
      answeredAtMs: 2500,
    });

    state = gameReducer(state, {
      type: 'ANSWER',
      outcome: 'pass',
      timestampMs: 4000,
    });
    expect(state.correctCount).toBe(1);
    expect(state.passCount).toBe(1);
    expect(state.lastOutcome).toBe('pass');
    expect(state.lastOutcomeSeq).toBe(2);
    expect(state.currentCard).toBe('Shark');
    expect(state.results[1]).toEqual({
      card: 'Eagle',
      outcome: 'pass',
      answeredAtMs: 4000,
    });

    // Answering the final card exhausts the deck and ends the round
    state = gameReducer(state, { type: 'ANSWER', outcome: 'correct' });
    expect(state.phase).toBe('ended');
    expect(state.correctCount).toBe(2);
    expect(state.passCount).toBe(1);
    expect(state.lastOutcome).toBe('correct');
    expect(state.lastOutcomeSeq).toBe(3);
    expect(state.currentIndex).toBe(3);
    expect(state.currentCard).toBeNull();

    // Summary reflects final stats accurately
    const summary = getGameSummary(state);
    expect(summary.score).toBe(2);
    expect(summary.passed).toBe(1);
    expect(summary.totalAnswered).toBe(3);
    expect(summary.accuracy).toBeCloseTo(2 / 3);
    expect(summary.durationMs).toBe(2500);
    expect(summary.results).toHaveLength(3);
    // Returned summary results are a copy
    summary.results.push({ card: 'Fake', outcome: 'pass', answeredAtMs: 0 });
    expect(state.results).toHaveLength(3);
  });

  it('starts directly in playing when countdownDurationSec is 0', () => {
    const initial = createInitialGameState({ countdownDurationSec: 0 });
    const started = gameReducer(initial, {
      type: 'START_ROUND',
      deckId: 'movies',
      deckTitle: 'Movies',
      cards: ['Alien', 'Jaws'],
      config: { shuffle: false },
    });
    expect(started.phase).toBe('playing');
    expect(started.countdownRemainingMs).toBe(0);
    expect(started.countdownRemainingSec).toBe(0);
    expect(started.currentCard).toBe('Alien');
  });

  it('uses deterministic shuffle when shuffle is enabled on START_ROUND', () => {
    const cards = ['A', 'B', 'C', 'D', 'E'];
    const seq = [0.1, 0.7, 0.3, 0.9];
    const makeRng = () => {
      let i = 0;
      return () => seq[i++ % seq.length];
    };

    const initial = createInitialGameState({ shuffle: true });
    const state = gameReducer(initial, {
      type: 'START_ROUND',
      deckId: 'd',
      deckTitle: 'D',
      cards,
      rng: makeRng(),
    });
    expect(state.queue).toEqual(shuffleCards(cards, makeRng()));
    expect(cards).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('transitions directly to ended for an empty deck', () => {
    const initial = createInitialGameState({ countdownDurationSec: 3 });
    const state = gameReducer(initial, {
      type: 'START_ROUND',
      deckId: 'empty',
      deckTitle: 'Empty',
      cards: [],
    });
    expect(state.phase).toBe('ended');
    expect(state.queue).toEqual([]);
    expect(state.currentCard).toBeNull();
    expect(state.countdownRemainingMs).toBe(0);
    expect(state.countdownRemainingSec).toBe(0);
  });

  it('resets prior round state when starting a new round', () => {
    let state = createInitialGameState({
      countdownDurationSec: 0,
      shuffle: false,
    });
    state = gameReducer(state, {
      type: 'START_ROUND',
      deckId: 'first',
      deckTitle: 'First',
      cards: ['A', 'B'],
    });
    state = gameReducer(state, { type: 'TICK_ROUND', deltaMs: 5000 });
    state = gameReducer(state, { type: 'ANSWER', outcome: 'correct' });
    state = gameReducer(state, { type: 'END_ROUND' });

    state = gameReducer(state, {
      type: 'START_ROUND',
      deckId: 'second',
      deckTitle: 'Second',
      cards: ['X', 'Y'],
      config: { roundDurationSec: 45 },
    });
    expect(state.deckId).toBe('second');
    expect(state.deckTitle).toBe('Second');
    expect(state.queue).toEqual(['X', 'Y']);
    expect(state.currentIndex).toBe(0);
    expect(state.currentCard).toBe('X');
    expect(state.results).toEqual([]);
    expect(state.correctCount).toBe(0);
    expect(state.passCount).toBe(0);
    expect(state.lastOutcome).toBeNull();
    expect(state.lastOutcomeSeq).toBe(0);
    expect(state.roundDurationMs).toBe(45_000);
    expect(state.timeRemainingMs).toBe(45_000);
  });

  it('ends round when round timer expires and clamps timeRemainingMs to 0', () => {
    let state = createInitialGameState({
      roundDurationSec: 10,
      countdownDurationSec: 0,
      shuffle: false,
    });
    state = gameReducer(state, {
      type: 'START_ROUND',
      deckId: 'd',
      deckTitle: 'D',
      cards: ['A', 'B'],
    });
    state = gameReducer(state, { type: 'TICK_ROUND', deltaMs: 12_500 });
    expect(state.phase).toBe('ended');
    expect(state.timeRemainingMs).toBe(0);
    // Answers after ending are ignored
    const afterAnswer = gameReducer(state, {
      type: 'ANSWER',
      outcome: 'correct',
    });
    expect(afterAnswer).toBe(state);
  });

  it('ignores non-positive ticks and out-of-phase events', () => {
    let state = createInitialGameState({
      roundDurationSec: 30,
      countdownDurationSec: 3,
    });

    // Out-of-phase in idle
    expect(gameReducer(state, { type: 'TICK_COUNTDOWN', deltaMs: 500 })).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'TICK_ROUND', deltaMs: 500 })).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'ANSWER', outcome: 'correct' })).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'PAUSE' })).toBe(state);
    expect(gameReducer(state, { type: 'RESUME' })).toBe(state);
    expect(gameReducer(state, { type: 'END_ROUND' })).toBe(state);

    // Non-positive countdown ticks ignored
    state = gameReducer(state, {
      type: 'START_ROUND',
      deckId: 'd',
      deckTitle: 'D',
      cards: ['A'],
    });
    expect(gameReducer(state, { type: 'TICK_COUNTDOWN', deltaMs: 0 })).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'TICK_COUNTDOWN', deltaMs: -100 })).toBe(
      state,
    );
    // Round ticks and answers ignored during countdown
    expect(gameReducer(state, { type: 'TICK_ROUND', deltaMs: 1000 })).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'ANSWER', outcome: 'correct' })).toBe(
      state,
    );

    // Non-positive round ticks ignored during playing
    state = gameReducer(state, { type: 'TICK_COUNTDOWN', deltaMs: 3000 });
    expect(gameReducer(state, { type: 'TICK_ROUND', deltaMs: 0 })).toBe(state);
    expect(gameReducer(state, { type: 'TICK_ROUND', deltaMs: -50 })).toBe(
      state,
    );
  });

  it('freezes round timer and rejects answers while paused, then resumes cleanly', () => {
    let state = createInitialGameState({
      roundDurationSec: 60,
      countdownDurationSec: 0,
      shuffle: false,
    });
    state = gameReducer(state, {
      type: 'START_ROUND',
      deckId: 'd',
      deckTitle: 'D',
      cards: ['A', 'B'],
    });
    state = gameReducer(state, { type: 'TICK_ROUND', deltaMs: 10_000 });
    state = gameReducer(state, { type: 'PAUSE' });
    expect(state.phase).toBe('paused');

    expect(gameReducer(state, { type: 'TICK_ROUND', deltaMs: 5000 })).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'ANSWER', outcome: 'correct' })).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'PAUSE' })).toBe(state);

    state = gameReducer(state, { type: 'RESUME' });
    expect(state.phase).toBe('playing');
    expect(state.timeRemainingMs).toBe(50_000);
    expect(gameReducer(state, { type: 'RESUME' })).toBe(state);

    state = gameReducer(state, { type: 'TICK_ROUND', deltaMs: 2000 });
    expect(state.timeRemainingMs).toBe(48_000);
  });

  it('allows END_ROUND from countdown, playing, and paused, and RESET preserves config', () => {
    const base = createInitialGameState({
      roundDurationSec: 120,
      countdownDurationSec: 3,
      controlsMode: 'tap',
    });

    const inCountdown = gameReducer(base, {
      type: 'START_ROUND',
      deckId: 'd',
      deckTitle: 'D',
      cards: ['A'],
    });
    expect(gameReducer(inCountdown, { type: 'END_ROUND' }).phase).toBe('ended');

    const inPlaying = gameReducer(inCountdown, {
      type: 'TICK_COUNTDOWN',
      deltaMs: 3000,
    });
    expect(gameReducer(inPlaying, { type: 'END_ROUND' }).phase).toBe('ended');

    const inPaused = gameReducer(inPlaying, { type: 'PAUSE' });
    const ended = gameReducer(inPaused, { type: 'END_ROUND' });
    expect(ended.phase).toBe('ended');

    const reset = gameReducer(ended, { type: 'RESET' });
    expect(reset).toEqual(createInitialGameState(base.config));
  });
});

describe('getGameSummary', () => {
  it('returns accuracy 0 when no cards have been answered', () => {
    const state = createInitialGameState({ roundDurationSec: 60 });
    const summary = getGameSummary(state);
    expect(summary).toEqual({
      deckId: null,
      deckTitle: '',
      score: 0,
      passed: 0,
      totalAnswered: 0,
      results: [],
      accuracy: 0,
      durationMs: 0,
    });
  });

  it('computes accuracy, duration, and does not share mutable results reference', () => {
    let state = createInitialGameState({
      roundDurationSec: 30,
      countdownDurationSec: 0,
      shuffle: false,
    });
    state = gameReducer(state, {
      type: 'START_ROUND',
      deckId: 'tech',
      deckTitle: 'Tech',
      cards: ['WiFi', 'USB', 'RAM', 'CPU'],
    });
    state = gameReducer(state, { type: 'TICK_ROUND', deltaMs: 7000 });
    state = gameReducer(state, { type: 'ANSWER', outcome: 'correct' });
    state = gameReducer(state, { type: 'ANSWER', outcome: 'correct' });
    state = gameReducer(state, { type: 'ANSWER', outcome: 'pass' });
    state = gameReducer(state, { type: 'ANSWER', outcome: 'correct' });

    const summary = getGameSummary(state);
    expect(summary.score).toBe(3);
    expect(summary.passed).toBe(1);
    expect(summary.totalAnswered).toBe(4);
    expect(summary.accuracy).toBe(0.75);
    expect(summary.durationMs).toBe(7000);
    summary.results[0].card = 'Mutated';
    expect(state.results[0].card).toBe('WiFi');
  });
});

describe('formatTimeRemaining', () => {
  it('formats seconds without leading zero under a minute and M:SS at or above a minute', () => {
    expect(formatTimeRemaining(0)).toBe('0');
    expect(formatTimeRemaining(-500)).toBe('0');
    expect(formatTimeRemaining(1)).toBe('1');
    expect(formatTimeRemaining(9001)).toBe('10');
    expect(formatTimeRemaining(59_000)).toBe('59');
    expect(formatTimeRemaining(59_001)).toBe('1:00');
    expect(formatTimeRemaining(60_000)).toBe('1:00');
    expect(formatTimeRemaining(65_000)).toBe('1:05');
    expect(formatTimeRemaining(120_000)).toBe('2:00');
  });
});
