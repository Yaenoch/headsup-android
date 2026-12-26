import type { SoundEffect, SoundPlayer } from '../types';

type AudioContextConstructor = new () => AudioContext;

interface ToneSpec {
  type: OscillatorType;
  frequency: number;
  frequencyEnd?: number;
  offsetSec: number;
  durationSec: number;
  volume: number;
  attackSec?: number;
}

const MIN_GAIN = 0.0001;

const EFFECT_PATTERNS: Readonly<Record<SoundEffect, readonly ToneSpec[]>> = {
  countdownTick: [
    {
      type: 'triangle',
      frequency: 660,
      offsetSec: 0,
      durationSec: 0.11,
      volume: 0.18,
      attackSec: 0.006,
    },
  ],
  roundStart: [
    {
      type: 'triangle',
      frequency: 523.25, // C5
      offsetSec: 0,
      durationSec: 0.12,
      volume: 0.18,
    },
    {
      type: 'triangle',
      frequency: 659.25, // E5
      offsetSec: 0.08,
      durationSec: 0.12,
      volume: 0.19,
    },
    {
      type: 'triangle',
      frequency: 783.99, // G5
      offsetSec: 0.16,
      durationSec: 0.14,
      volume: 0.2,
    },
    {
      type: 'sine',
      frequency: 1046.5, // C6
      offsetSec: 0.24,
      durationSec: 0.28,
      volume: 0.22,
    },
  ],
  correct: [
    {
      type: 'sine',
      frequency: 659.25, // E5
      offsetSec: 0,
      durationSec: 0.09,
      volume: 0.2,
    },
    {
      type: 'sine',
      frequency: 830.61, // G#5
      offsetSec: 0.065,
      durationSec: 0.1,
      volume: 0.22,
    },
    {
      type: 'triangle',
      frequency: 987.77, // B5
      offsetSec: 0.13,
      durationSec: 0.14,
      volume: 0.22,
    },
    {
      type: 'sine',
      frequency: 1318.51, // E6
      offsetSec: 0.19,
      durationSec: 0.24,
      volume: 0.2,
    },
  ],
  pass: [
    {
      type: 'triangle',
      frequency: 392.0, // G4
      frequencyEnd: 311.13, // Eb4
      offsetSec: 0,
      durationSec: 0.14,
      volume: 0.15,
    },
    {
      type: 'sine',
      frequency: 293.66, // D4
      frequencyEnd: 220.0, // A3
      offsetSec: 0.09,
      durationSec: 0.18,
      volume: 0.14,
    },
  ],
  tickUrgent: [
    {
      type: 'square',
      frequency: 880,
      offsetSec: 0,
      durationSec: 0.055,
      volume: 0.1,
      attackSec: 0.004,
    },
    {
      type: 'square',
      frequency: 1046.5,
      offsetSec: 0.075,
      durationSec: 0.06,
      volume: 0.11,
      attackSec: 0.004,
    },
  ],
  roundEnd: [
    {
      type: 'triangle',
      frequency: 523.25, // C5
      offsetSec: 0,
      durationSec: 0.15,
      volume: 0.18,
    },
    {
      type: 'triangle',
      frequency: 659.25, // E5
      offsetSec: 0.11,
      durationSec: 0.15,
      volume: 0.19,
    },
    {
      type: 'triangle',
      frequency: 783.99, // G5
      offsetSec: 0.22,
      durationSec: 0.18,
      volume: 0.2,
    },
    {
      type: 'sine',
      frequency: 1046.5, // C6
      offsetSec: 0.34,
      durationSec: 0.45,
      volume: 0.22,
    },
    {
      type: 'sine',
      frequency: 523.25, // C5 harmony
      offsetSec: 0.34,
      durationSec: 0.45,
      volume: 0.12,
    },
  ],
  buttonTap: [
    {
      type: 'sine',
      frequency: 880,
      frequencyEnd: 620,
      offsetSec: 0,
      durationSec: 0.045,
      volume: 0.12,
      attackSec: 0.003,
    },
  ],
};

function getAudioContextConstructor(): AudioContextConstructor | null {
  const scope = globalThis as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

function scheduleTone(
  ctx: AudioContext,
  spec: ToneSpec,
  baseTimeSec: number,
): void {
  const startTime = baseTimeSec + spec.offsetSec;
  const attackSec = spec.attackSec ?? 0.008;
  const endTime = startTime + spec.durationSec;

  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = spec.type;
  oscillator.frequency.setValueAtTime(spec.frequency, startTime);
  if (spec.frequencyEnd !== undefined) {
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(20, spec.frequencyEnd),
      endTime,
    );
  }

  gainNode.gain.setValueAtTime(MIN_GAIN, startTime);
  gainNode.gain.linearRampToValueAtTime(
    spec.volume,
    startTime + Math.min(attackSec, spec.durationSec * 0.4),
  );
  gainNode.gain.exponentialRampToValueAtTime(MIN_GAIN, endTime);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start(startTime);
  oscillator.stop(endTime + 0.01);
}

/**
 * Creates a Web Audio API synthesized SFX player that degrades safely to a
 * no-op when AudioContext is unavailable or blocked by autoplay policies.
 */
export function createSoundPlayer(options?: {
  initialMuted?: boolean;
}): SoundPlayer {
  let muted = options?.initialMuted ?? false;
  let context: AudioContext | null = null;

  function ensureContext(): AudioContext | null {
    if (context) {
      return context;
    }
    const Ctor = getAudioContextConstructor();
    if (!Ctor) {
      return null;
    }
    try {
      context = new Ctor();
      return context;
    } catch {
      return null;
    }
  }

  return {
    play(effect: SoundEffect): void {
      if (muted) {
        return;
      }
      const ctx = ensureContext();
      if (!ctx) {
        return;
      }

      try {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          Promise.resolve(ctx.resume()).catch(() => {});
        }
        const pattern = EFFECT_PATTERNS[effect];
        const baseTime = ctx.currentTime;
        for (const spec of pattern) {
          scheduleTone(ctx, spec, baseTime);
        }
      } catch {
        // Ignore audio scheduling errors in restricted environments.
      }
    },

    async unlock(): Promise<void> {
      const ctx = ensureContext();
      if (!ctx) {
        return;
      }
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try {
          await ctx.resume();
        } catch {
          // Ignore resume rejections (e.g., blocked before user gesture).
        }
      }
    },

    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
    },

    isMuted(): boolean {
      return muted;
    },
  };
}
