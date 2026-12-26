import { describe, expect, it } from 'vitest';
import { DEFAULT_TILT_CONFIG, type OrientationSample } from '../types';
import {
  createInitialTiltState,
  normalizeTiltAngle,
  stepTiltDetector,
} from './index';

function makeSample(
  timestampMs: number,
  overrides: Partial<OrientationSample> = {},
): OrientationSample {
  return {
    beta: 0,
    gamma: 0,
    timestampMs,
    ...overrides,
  };
}

describe('normalizeTiltAngle', () => {
  it('returns 0 when angle equals neutral and handles simple deltas', () => {
    expect(normalizeTiltAngle(0, 0)).toBe(0);
    expect(normalizeTiltAngle(90, 90)).toBe(0);
    expect(normalizeTiltAngle(35, 0)).toBe(35);
    expect(normalizeTiltAngle(-35, 0)).toBe(-35);
    expect(normalizeTiltAngle(120, 90)).toBe(30);
  });

  it('wraps around the 180/-180 seam', () => {
    expect(normalizeTiltAngle(-170, 170)).toBe(20);
    expect(normalizeTiltAngle(170, -170)).toBe(-20);
    expect(normalizeTiltAngle(180, 0)).toBe(180);
    expect(normalizeTiltAngle(-180, 0)).toBe(-180);
    expect(normalizeTiltAngle(190, 0)).toBe(-170);
    expect(normalizeTiltAngle(-190, 0)).toBe(170);
    expect(normalizeTiltAngle(540, 0)).toBe(180);
    expect(normalizeTiltAngle(-540, 0)).toBe(-180);
  });

  it('returns 0 for non-finite inputs', () => {
    expect(normalizeTiltAngle(Number.NaN, 0)).toBe(0);
    expect(normalizeTiltAngle(Number.POSITIVE_INFINITY, 0)).toBe(0);
  });
});

describe('stepTiltDetector', () => {
  it('triggers correct after holdDurationMs and does not double-fire while held', () => {
    let state = createInitialTiltState();

    // Start tilt at t=0 -> pending, no action yet
    let step = stepTiltDetector(state, makeSample(0, { gamma: 40 }));
    expect(step.action).toBeNull();
    expect(step.state.zone).toBe('correct');
    expect(step.state.pendingZone).toBe('correct');
    expect(step.state.pendingSinceMs).toBe(0);
    state = step.state;

    // Below holdDurationMs (120ms) -> still pending
    step = stepTiltDetector(state, makeSample(100, { gamma: 45 }));
    expect(step.action).toBeNull();
    expect(step.state.pendingSinceMs).toBe(0);
    state = step.state;

    // Reaches holdDurationMs -> fires correct and disarms
    step = stepTiltDetector(state, makeSample(120, { gamma: 42 }));
    expect(step.action).toBe('correct');
    expect(step.state.armed).toBe(false);
    expect(step.state.lastAction).toBe('correct');
    expect(step.state.lastTriggerAtMs).toBe(120);
    expect(step.state.pendingZone).toBeNull();
    expect(step.state.pendingSinceMs).toBeNull();
    state = step.state;

    // Continued tilt well past cooldown must NOT fire again without neutral reset
    step = stepTiltDetector(state, makeSample(1000, { gamma: 50 }));
    expect(step.action).toBeNull();
    expect(step.state.armed).toBe(false);
  });

  it('triggers pass for negative tilt beyond -passThresholdDeg', () => {
    let state = createInitialTiltState();

    let step = stepTiltDetector(state, makeSample(0, { gamma: -35 }));
    expect(step.action).toBeNull();
    expect(step.state.pendingZone).toBe('pass');
    state = step.state;

    step = stepTiltDetector(state, makeSample(120, { gamma: -38 }));
    expect(step.action).toBe('pass');
    expect(step.state.armed).toBe(false);
    expect(step.state.lastAction).toBe('pass');
  });

  it('suppresses jitter that dips back below threshold before holdDurationMs', () => {
    let state = createInitialTiltState();

    state = stepTiltDetector(state, makeSample(0, { gamma: 40 })).state;
    // Brief jitter back into neutral band at t=80
    let step = stepTiltDetector(state, makeSample(80, { gamma: 30 }));
    expect(step.action).toBeNull();
    expect(step.state.zone).toBe('neutral');
    expect(step.state.pendingZone).toBeNull();
    expect(step.state.pendingSinceMs).toBeNull();
    state = step.state;

    // Re-entering threshold at t=100 restarts the hold timer
    step = stepTiltDetector(state, makeSample(100, { gamma: 40 }));
    expect(step.action).toBeNull();
    expect(step.state.pendingSinceMs).toBe(100);
    state = step.state;

    step = stepTiltDetector(state, makeSample(219, { gamma: 40 }));
    expect(step.action).toBeNull();
    state = step.state;

    step = stepTiltDetector(state, makeSample(220, { gamma: 40 }));
    expect(step.action).toBe('correct');
  });

  it('restarts hold timer when switching directly from correct to pass while armed', () => {
    let state = createInitialTiltState();

    state = stepTiltDetector(state, makeSample(0, { gamma: 40 })).state;
    let step = stepTiltDetector(state, makeSample(100, { gamma: -40 }));
    expect(step.action).toBeNull();
    expect(step.state.pendingZone).toBe('pass');
    expect(step.state.pendingSinceMs).toBe(100);
    state = step.state;

    step = stepTiltDetector(state, makeSample(220, { gamma: -40 }));
    expect(step.action).toBe('pass');
  });

  it('enforces neutral reset hysteresis band and cooldown before re-arming', () => {
    let state = createInitialTiltState();

    // Fire correct at t=120
    state = stepTiltDetector(state, makeSample(0, { gamma: 40 })).state;
    let step = stepTiltDetector(state, makeSample(120, { gamma: 40 }));
    expect(step.action).toBe('correct');
    state = step.state;

    // Return to neutral at t=200 (before cooldownMs=350 elapses at t=470) -> stays disarmed
    step = stepTiltDetector(state, makeSample(200, { gamma: 0 }));
    expect(step.action).toBeNull();
    expect(step.state.armed).toBe(false);
    state = step.state;

    // Still outside neutralResetDeg (15) after cooldown -> stays disarmed
    step = stepTiltDetector(state, makeSample(500, { gamma: 20 }));
    expect(step.action).toBeNull();
    expect(step.state.armed).toBe(false);
    state = step.state;

    // Re-enter neutralResetDeg (<= 15) after cooldown -> re-arms
    step = stepTiltDetector(state, makeSample(520, { gamma: 15 }));
    expect(step.action).toBeNull();
    expect(step.state.armed).toBe(true);
    state = step.state;

    // Subsequent tilt can now trigger pass
    state = stepTiltDetector(state, makeSample(550, { gamma: -40 })).state;
    step = stepTiltDetector(state, makeSample(670, { gamma: -40 }));
    expect(step.action).toBe('pass');
  });

  it('supports immediate trigger when holdDurationMs is 0 while still respecting cooldown', () => {
    const cfg = { holdDurationMs: 0, cooldownMs: 300 };
    let state = createInitialTiltState();

    let step = stepTiltDetector(state, makeSample(100, { gamma: 40 }), cfg);
    expect(step.action).toBe('correct');
    expect(step.state.armed).toBe(false);
    state = step.state;

    // Neutral at t=200 -> still inside cooldown (needs t >= 400)
    step = stepTiltDetector(state, makeSample(200, { gamma: 0 }), cfg);
    expect(step.state.armed).toBe(false);
    state = step.state;

    // Neutral at t=400 -> re-arms
    step = stepTiltDetector(state, makeSample(400, { gamma: 0 }), cfg);
    expect(step.state.armed).toBe(true);
    state = step.state;

    // Fires immediately again
    step = stepTiltDetector(state, makeSample(410, { gamma: -40 }), cfg);
    expect(step.action).toBe('pass');
  });

  it('respects cooldown even if state is already armed with a recent lastTriggerAtMs', () => {
    const armedDuringCooldown = {
      ...createInitialTiltState(),
      armed: true,
      lastTriggerAtMs: 100,
    };
    const step = stepTiltDetector(
      armedDuringCooldown,
      makeSample(200, { gamma: 45 }),
      { holdDurationMs: 0, cooldownMs: 350 },
    );
    expect(step.action).toBeNull();
    expect(step.state.pendingZone).toBeNull();
  });

  it('supports beta axis selection, custom neutralAngleDeg, and inversion', () => {
    const cfg = {
      axis: 'beta' as const,
      neutralAngleDeg: 90,
      invert: true,
      holdDurationMs: 100,
      cooldownMs: 300,
    };
    let state = createInitialTiltState();

    // beta=130 -> delta=+40 -> inverted=-40 -> 'pass'
    let step = stepTiltDetector(state, makeSample(0, { beta: 130, gamma: 0 }), cfg);
    expect(step.action).toBeNull();
    expect(step.state.pendingZone).toBe('pass');
    state = step.state;

    step = stepTiltDetector(state, makeSample(100, { beta: 130, gamma: 0 }), cfg);
    expect(step.action).toBe('pass');
    state = step.state;

    // Re-arm near beta=90 after cooldown
    step = stepTiltDetector(state, makeSample(450, { beta: 95 }), cfg);
    expect(step.state.armed).toBe(true);
    state = step.state;

    // beta=50 -> delta=-40 -> inverted=+40 -> 'correct'
    state = stepTiltDetector(state, makeSample(500, { beta: 50 }), cfg).state;
    step = stepTiltDetector(state, makeSample(600, { beta: 50 }), cfg);
    expect(step.action).toBe('correct');
  });

  it('handles 180/-180 wrap-around correctly when neutralAngleDeg is near +/-180', () => {
    const cfg = {
      axis: 'beta' as const,
      neutralAngleDeg: 170,
      correctThresholdDeg: 30,
      passThresholdDeg: 30,
      neutralResetDeg: 10,
      holdDurationMs: 100,
    };
    let state = createInitialTiltState();

    // beta=-160 relative to neutral=170 is +30 deg across the seam -> 'correct'
    state = stepTiltDetector(state, makeSample(0, { beta: -160 }), cfg).state;
    let step = stepTiltDetector(state, makeSample(100, { beta: -160 }), cfg);
    expect(step.action).toBe('correct');
    state = step.state;

    // beta=-185 wraps to +175, which is +5 deg from 170 -> inside neutralResetDeg
    step = stepTiltDetector(
      state,
      makeSample(100 + DEFAULT_TILT_CONFIG.cooldownMs, { beta: 175 }),
      cfg,
    );
    expect(step.state.armed).toBe(true);
    state = step.state;

    // beta=135 relative to 170 is -35 deg -> 'pass'
    state = stepTiltDetector(state, makeSample(500, { beta: 135 }), cfg).state;
    step = stepTiltDetector(state, makeSample(600, { beta: 135 }), cfg);
    expect(step.action).toBe('pass');
  });
});
