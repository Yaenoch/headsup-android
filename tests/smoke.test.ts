import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GAME_CONFIG,
  DEFAULT_TILT_CONFIG,
  ROUND_DURATION_OPTIONS,
} from '../src/types';
import {
  createInitialGameState,
  createInitialTiltState,
  formatTimeRemaining,
  normalizeTiltAngle,
} from '../src/engine';
import {
  STORAGE_KEY_CUSTOM_DECKS,
  createSoundPlayer,
  deckStore,
} from '../src/data';

describe('T1 scaffold smoke test', () => {
  it('exports frozen default game and tilt configs', () => {
    expect(Object.isFrozen(DEFAULT_GAME_CONFIG)).toBe(true);
    expect(Object.isFrozen(DEFAULT_TILT_CONFIG)).toBe(true);
    expect(ROUND_DURATION_OPTIONS).toEqual([30, 60, 90, 120]);
    expect(DEFAULT_GAME_CONFIG.roundDurationSec).toBe(60);
    expect(DEFAULT_TILT_CONFIG.neutralResetDeg).toBeLessThan(
      DEFAULT_TILT_CONFIG.correctThresholdDeg,
    );
  });

  it('wires engine stub exports cleanly', () => {
    const state = createInitialGameState({ roundDurationSec: 30 });
    expect(state.phase).toBe('idle');
    expect(state.timeRemainingMs).toBe(30_000);
    expect(formatTimeRemaining(65_000)).toBe('1:05');

    const tilt = createInitialTiltState();
    expect(tilt.armed).toBe(true);
    expect(normalizeTiltAngle(190, 0)).toBe(-170);
  });

  it('wires data stub exports cleanly', () => {
    expect(STORAGE_KEY_CUSTOM_DECKS).toBe('headsup.customDecks.v1');
    expect(typeof deckStore.listDecks).toBe('function');

    const player = createSoundPlayer({ initialMuted: false });
    expect(player.isMuted()).toBe(false);
    player.setMuted(true);
    expect(player.isMuted()).toBe(true);
    expect(() => player.play('correct')).not.toThrow();
  });
});
