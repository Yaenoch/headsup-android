import {
  DEFAULT_TILT_CONFIG,
  type CardOutcome,
  type OrientationSample,
  type TiltConfig,
  type TiltState,
  type TiltStepResult,
  type TiltZone,
} from '../types';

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

/**
 * Computes the signed angular delta (angleDeg - neutralAngleDeg) wrapped into [-180, 180].
 */
export function normalizeTiltAngle(
  angleDeg: number,
  neutralAngleDeg: number,
): number {
  let delta = angleDeg - neutralAngleDeg;
  if (!Number.isFinite(delta)) {
    return 0;
  }
  delta %= 360;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta === 0 ? 0 : delta;
}

export function stepTiltDetector(
  state: TiltState,
  sample: OrientationSample,
  config?: Partial<TiltConfig>,
): TiltStepResult {
  const cfg: TiltConfig = { ...DEFAULT_TILT_CONFIG, ...config };
  const raw = sample[cfg.axis];
  const delta =
    normalizeTiltAngle(raw, cfg.neutralAngleDeg) * (cfg.invert ? -1 : 1);

  const zone: TiltZone =
    delta >= cfg.correctThresholdDeg
      ? 'correct'
      : delta <= -cfg.passThresholdDeg
        ? 'pass'
        : 'neutral';

  const cooldownElapsed =
    state.lastTriggerAtMs === null ||
    sample.timestampMs - state.lastTriggerAtMs >= cfg.cooldownMs;

  if (!state.armed) {
    const canRearm = Math.abs(delta) <= cfg.neutralResetDeg && cooldownElapsed;
    return {
      state: {
        ...state,
        armed: canRearm,
        zone,
        pendingZone: null,
        pendingSinceMs: null,
      },
      action: null,
    };
  }

  if (zone === 'neutral') {
    return {
      state: {
        ...state,
        zone: 'neutral',
        pendingZone: null,
        pendingSinceMs: null,
      },
      action: null,
    };
  }

  if (!cooldownElapsed) {
    return {
      state: {
        ...state,
        zone,
        pendingZone: null,
        pendingSinceMs: null,
      },
      action: null,
    };
  }

  const pendingSinceMs =
    state.pendingZone === zone && state.pendingSinceMs !== null
      ? state.pendingSinceMs
      : sample.timestampMs;

  if (sample.timestampMs - pendingSinceMs >= cfg.holdDurationMs) {
    const action: CardOutcome = zone;
    return {
      state: {
        armed: false,
        zone,
        pendingZone: null,
        pendingSinceMs: null,
        lastTriggerAtMs: sample.timestampMs,
        lastAction: action,
      },
      action,
    };
  }

  return {
    state: {
      ...state,
      zone,
      pendingZone: zone,
      pendingSinceMs,
    },
    action: null,
  };
}
