import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SoundEffect } from '../types';
import { createSoundPlayer } from './index';

const ALL_EFFECTS: readonly SoundEffect[] = [
  'countdownTick',
  'roundStart',
  'correct',
  'pass',
  'tickUrgent',
  'roundEnd',
  'buttonTap',
];

function createMockAudioContext(options?: {
  state?: AudioContextState;
  resumeImpl?: () => Promise<void>;
}) {
  const oscillators: Array<{
    type: OscillatorType;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    connect: ReturnType<typeof vi.fn>;
    frequency: {
      setValueAtTime: ReturnType<typeof vi.fn>;
      exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
    };
  }> = [];

  const gains: Array<{
    connect: ReturnType<typeof vi.fn>;
    gain: {
      setValueAtTime: ReturnType<typeof vi.fn>;
      linearRampToValueAtTime: ReturnType<typeof vi.fn>;
      exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
    };
  }> = [];

  const destination = { id: 'mock-destination' };
  const ctx = {
    state: options?.state ?? ('running' as AudioContextState),
    currentTime: 1.5,
    destination,
    resume: vi.fn(
      options?.resumeImpl ??
        (async () => {
          ctx.state = 'running';
        }),
    ),
    createOscillator: vi.fn(() => {
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc;
    }),
    createGain: vi.fn(() => {
      const gain = {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      };
      gains.push(gain);
      return gain;
    }),
  };

  return { ctx, oscillators, gains, destination };
}

function setAudioGlobals(
  audioContext?: unknown,
  webkitAudioContext?: unknown,
): void {
  const scope = globalThis as {
    AudioContext?: unknown;
    webkitAudioContext?: unknown;
  };
  if (audioContext === undefined) {
    delete scope.AudioContext;
  } else {
    scope.AudioContext = audioContext;
  }
  if (webkitAudioContext === undefined) {
    delete scope.webkitAudioContext;
  } else {
    scope.webkitAudioContext = webkitAudioContext;
  }
}

describe('createSoundPlayer', () => {
  afterEach(() => {
    setAudioGlobals(undefined, undefined);
    vi.restoreAllMocks();
  });

  it('safely no-ops when AudioContext is absent', async () => {
    setAudioGlobals(undefined, undefined);
    const player = createSoundPlayer();

    await expect(player.unlock()).resolves.toBeUndefined();
    for (const effect of ALL_EFFECTS) {
      expect(() => player.play(effect)).not.toThrow();
    }
  });

  it('tracks mute state and suppresses playback while muted', () => {
    const mock = createMockAudioContext();
    const AudioContextSpy = vi.fn(() => mock.ctx);
    setAudioGlobals(AudioContextSpy);

    const player = createSoundPlayer({ initialMuted: true });
    expect(player.isMuted()).toBe(true);

    player.play('correct');
    expect(AudioContextSpy).not.toHaveBeenCalled();
    expect(mock.oscillators).toHaveLength(0);

    player.setMuted(false);
    expect(player.isMuted()).toBe(false);
    player.play('correct');
    expect(AudioContextSpy).toHaveBeenCalledTimes(1);
    expect(mock.oscillators.length).toBeGreaterThan(0);

    const countAfterFirst = mock.oscillators.length;
    player.setMuted(true);
    player.play('pass');
    expect(mock.oscillators).toHaveLength(countAfterFirst);
  });

  it('unlock() resumes a suspended AudioContext', async () => {
    const mock = createMockAudioContext({ state: 'suspended' });
    setAudioGlobals(vi.fn(() => mock.ctx));

    const player = createSoundPlayer();
    await player.unlock();

    expect(mock.ctx.resume).toHaveBeenCalledTimes(1);
    expect(mock.ctx.state).toBe('running');
  });

  it('falls back to webkitAudioContext when AudioContext is missing', () => {
    const mock = createMockAudioContext();
    const webkitSpy = vi.fn(() => mock.ctx);
    setAudioGlobals(undefined, webkitSpy);

    const player = createSoundPlayer();
    player.play('buttonTap');

    expect(webkitSpy).toHaveBeenCalledTimes(1);
    expect(mock.oscillators.length).toBeGreaterThan(0);
  });

  it('schedules oscillator and gain envelopes for all 7 SoundEffect values', () => {
    const mock = createMockAudioContext();
    setAudioGlobals(vi.fn(() => mock.ctx));
    const player = createSoundPlayer();

    for (const effect of ALL_EFFECTS) {
      const before = mock.oscillators.length;
      player.play(effect);
      const added = mock.oscillators.slice(before);
      expect(added.length).toBeGreaterThan(0);

      for (const osc of added) {
        expect(osc.frequency.setValueAtTime).toHaveBeenCalled();
        expect(osc.connect).toHaveBeenCalled();
        expect(osc.start).toHaveBeenCalled();
        expect(osc.stop).toHaveBeenCalled();
      }
      const addedGains = mock.gains.slice(before);
      expect(addedGains).toHaveLength(added.length);
      for (const gain of addedGains) {
        expect(gain.gain.setValueAtTime).toHaveBeenCalled();
        expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalled();
        expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalled();
        expect(gain.connect).toHaveBeenCalledWith(mock.destination);
      }
    }
  });

  it('handles throwing AudioContext constructor and rejecting resume() safely', async () => {
    setAudioGlobals(
      vi.fn(() => {
        throw new Error('Blocked');
      }),
    );
    const brokenPlayer = createSoundPlayer();
    await expect(brokenPlayer.unlock()).resolves.toBeUndefined();
    expect(() => brokenPlayer.play('roundStart')).not.toThrow();

    const rejectingMock = createMockAudioContext({
      state: 'suspended',
      resumeImpl: async () => {
        throw new Error('NotAllowedError');
      },
    });
    setAudioGlobals(vi.fn(() => rejectingMock.ctx));
    const suspendedPlayer = createSoundPlayer();
    await expect(suspendedPlayer.unlock()).resolves.toBeUndefined();
    expect(() => suspendedPlayer.play('countdownTick')).not.toThrow();
  });

  it('handles throwing oscillator scheduling without crashing', () => {
    const mock = createMockAudioContext();
    mock.ctx.createOscillator.mockImplementation(() => {
      throw new Error('Audio hardware unavailable');
    });
    setAudioGlobals(vi.fn(() => mock.ctx));

    const player = createSoundPlayer();
    expect(() => player.play('roundEnd')).not.toThrow();
  });
});
