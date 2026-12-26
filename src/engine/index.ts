/**
 * Pure TypeScript game engine barrel (T2).
 *
 * Strict boundary rules:
 * - Zero React, DOM, timer, or Capacitor imports.
 * - Import shared contracts exclusively from ../types.
 */

export {
  shuffleCards,
  createInitialGameState,
  gameReducer,
  getGameSummary,
  formatTimeRemaining,
} from './gameMachine';

export {
  createInitialTiltState,
  normalizeTiltAngle,
  stepTiltDetector,
} from './tiltDetector';
