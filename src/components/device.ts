import { Capacitor } from '@capacitor/core';
import type {
  HapticStyle,
  MotionSubscription,
  OrientationSample,
} from '../types';

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function isMotionAvailable(): boolean {
  try {
    if (Capacitor.isNativePlatform()) {
      return true;
    }
    return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  } catch {
    return false;
  }
}

export async function triggerHaptic(
  style: HapticStyle,
  enabled: boolean,
): Promise<void> {
  if (!enabled) return;
  try {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    const { Haptics, ImpactStyle, NotificationType } = await import(
      '@capacitor/haptics'
    );
    switch (style) {
      case 'correct':
        await Haptics.notification({ type: NotificationType.Success });
        break;
      case 'pass':
        await Haptics.notification({ type: NotificationType.Warning });
        break;
      case 'countdown':
        await Haptics.impact({ style: ImpactStyle.Light });
        break;
      case 'roundEnd':
        await Haptics.impact({ style: ImpactStyle.Heavy });
        break;
      case 'tap':
        await Haptics.selectionChanged();
        break;
    }
  } catch {
    // Gracefully no-op when haptics are unavailable or unsupported.
  }
}

export async function lockLandscape(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { ScreenOrientation } = await import(
        '@capacitor/screen-orientation'
      );
      await ScreenOrientation.lock({ orientation: 'landscape' });
      return;
    }
    if (
      typeof screen !== 'undefined' &&
      screen.orientation &&
      typeof (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock === 'function'
    ) {
      await (
        screen.orientation as ScreenOrientation & {
          lock: (o: string) => Promise<void>;
        }
      ).lock('landscape');
    }
  } catch {
    // Browsers commonly reject orientation lock outside fullscreen; safely ignore.
  }
}

export async function unlockOrientation(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { ScreenOrientation } = await import(
        '@capacitor/screen-orientation'
      );
      await ScreenOrientation.unlock();
      return;
    }
    if (
      typeof screen !== 'undefined' &&
      screen.orientation &&
      typeof screen.orientation.unlock === 'function'
    ) {
      screen.orientation.unlock();
    }
  } catch {
    // Gracefully ignore unsupported orientation unlock.
  }
}

export async function subscribeDeviceOrientation(
  onSample: (sample: OrientationSample) => void,
): Promise<MotionSubscription> {
  let stopped = false;
  let cleanup: (() => Promise<void> | void) | null = null;

  const stop = async (): Promise<void> => {
    if (stopped) return;
    stopped = true;
    const fn = cleanup;
    cleanup = null;
    if (fn) {
      try {
        await fn();
      } catch {
        // Swallow cleanup errors.
      }
    }
  };

  try {
    if (Capacitor.isNativePlatform()) {
      const { Motion } = await import('@capacitor/motion');
      const handle = await Motion.addListener('orientation', (event) => {
        if (stopped) return;
        const beta = Number.isFinite(event.beta) ? event.beta : 0;
        const gamma = Number.isFinite(event.gamma) ? event.gamma : 0;
        const alpha = Number.isFinite(event.alpha) ? event.alpha : undefined;
        onSample({
          beta,
          gamma,
          alpha,
          timestampMs: nowMs(),
        });
      });

      if (stopped) {
        await handle.remove();
        return { stop };
      }

      cleanup = async () => {
        await handle.remove();
      };
      return { stop };
    }

    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      const OrientationCtor =
        window.DeviceOrientationEvent as DeviceOrientationEventWithPermission;
      if (typeof OrientationCtor.requestPermission === 'function') {
        const permission = await OrientationCtor.requestPermission();
        if (permission !== 'granted' || stopped) {
          return { stop };
        }
      }

      const listener = (event: DeviceOrientationEvent) => {
        if (stopped) return;
        if (typeof event.beta !== 'number' || typeof event.gamma !== 'number') {
          return;
        }
        if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) {
          return;
        }
        onSample({
          beta: event.beta,
          gamma: event.gamma,
          alpha:
            typeof event.alpha === 'number' && Number.isFinite(event.alpha)
              ? event.alpha
              : undefined,
          timestampMs: nowMs(),
        });
      };

      window.addEventListener('deviceorientation', listener);
      cleanup = () => {
        window.removeEventListener('deviceorientation', listener);
      };
    }
  } catch {
    // Never throw in unsupported or permission-denied environments.
  }

  return { stop };
}
