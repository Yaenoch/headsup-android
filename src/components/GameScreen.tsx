import { useEffect, useState } from 'react';
import {
  Check,
  Home,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import { formatTimeRemaining } from '../engine';
import type { CardOutcome, ControlsMode, GamePhase } from '../types';

export interface GameScreenProps {
  deckTitle: string;
  currentCard: string | null;
  phase: GamePhase;
  correctCount: number;
  passCount: number;
  timeRemainingMs: number;
  roundDurationMs: number;
  lastOutcome: CardOutcome | null;
  lastOutcomeSeq: number;
  controlsMode: ControlsMode;
  onAnswer: (outcome: CardOutcome) => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

const FLASH_DURATION_MS = 450;

export function GameScreen({
  deckTitle,
  currentCard,
  phase,
  correctCount,
  passCount,
  timeRemainingMs,
  roundDurationMs,
  lastOutcome,
  lastOutcomeSeq,
  controlsMode,
  onAnswer,
  onPause,
  onResume,
  onRestart,
  onQuit,
}: GameScreenProps) {
  const [activeFlash, setActiveFlash] = useState<{
    outcome: CardOutcome;
    seq: number;
  } | null>(null);

  const isPaused = phase === 'paused';
  const isPlaying = phase === 'playing';
  const isUrgent = timeRemainingMs <= 10_000;
  const progressPct =
    roundDurationMs > 0
      ? Math.max(0, Math.min(100, (timeRemainingMs / roundDurationMs) * 100))
      : 0;
  const formattedTime = formatTimeRemaining(timeRemainingMs);

  // Re-trigger full-screen flash feedback cleanly on every new lastOutcomeSeq.
  useEffect(() => {
    if (lastOutcomeSeq <= 0 || lastOutcome === null) {
      setActiveFlash(null);
      return;
    }
    setActiveFlash({ outcome: lastOutcome, seq: lastOutcomeSeq });
    const timer = window.setTimeout(() => {
      setActiveFlash((current) =>
        current && current.seq === lastOutcomeSeq ? null : current,
      );
    }, FLASH_DURATION_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [lastOutcome, lastOutcomeSeq]);

  // Keyboard shortcuts: ArrowDown / Space = correct, ArrowUp = pass, Escape = pause/resume.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        if (phase === 'playing') {
          onPause();
        } else if (phase === 'paused') {
          onResume();
        }
        return;
      }

      if (phase !== 'playing' || currentCard === null) {
        return;
      }

      if (
        event.key === 'ArrowDown' ||
        event.key === ' ' ||
        event.code === 'Space'
      ) {
        event.preventDefault();
        onAnswer('correct');
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        onAnswer('pass');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [phase, currentCard, onAnswer, onPause, onResume]);

  const bgClass =
    activeFlash?.outcome === 'correct'
      ? 'from-emerald-600 via-emerald-700 to-green-900'
      : activeFlash?.outcome === 'pass'
        ? 'from-amber-500 via-amber-600 to-orange-800'
        : isUrgent
          ? 'from-rose-950 via-slate-950 to-indigo-950'
          : 'from-indigo-950 via-slate-950 to-violet-950';

  const cardTextClass =
    currentCard && currentCard.length > 26
      ? 'text-[clamp(1.75rem,6.2vw,4.5rem)]'
      : currentCard && currentCard.length > 16
        ? 'text-[clamp(2.25rem,7.8vw,5.5rem)]'
        : 'text-[clamp(2.75rem,10vw,6.75rem)]';

  return (
    <main
      data-flash={activeFlash?.outcome ?? 'none'}
      data-flash-seq={activeFlash?.seq ?? 0}
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br text-white transition-colors duration-150 select-none ${bgClass}`}
    >
      {/* Top Progress Bar */}
      <div className="h-2.5 w-full shrink-0 bg-white/10" aria-hidden="true">
        <div
          className={`h-full transition-[width] duration-100 ease-linear ${
            isUrgent
              ? 'bg-gradient-to-r from-rose-500 to-amber-400'
              : 'bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Top HUD */}
      <header className="relative z-10 flex w-full items-center justify-between gap-3 px-4 pt-3 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-3">
          <div
            aria-label={`Correct count: ${correctCount}`}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-sm font-black text-emerald-100 backdrop-blur sm:px-4 sm:py-2 sm:text-base"
          >
            <Check className="h-4 w-4 text-emerald-300 sm:h-5 sm:w-5" aria-hidden="true" />
            <span>{correctCount}</span>
          </div>

          <div
            aria-label={`Pass count: ${passCount}`}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-sm font-black text-amber-100 backdrop-blur sm:px-4 sm:py-2 sm:text-base"
          >
            <SkipForward className="h-4 w-4 text-amber-300 sm:h-5 sm:w-5" aria-hidden="true" />
            <span>{passCount}</span>
          </div>

          <span className="hidden truncate text-xs font-bold tracking-wider text-white/60 uppercase md:inline">
            {deckTitle}
          </span>
        </div>

        {/* Countdown Clock */}
        <div
          aria-label={`Time remaining: ${formattedTime}`}
          data-urgent={isUrgent ? 'true' : 'false'}
          className={`rounded-2xl border px-4 py-1.5 text-xl font-black tabular-nums tracking-tight backdrop-blur sm:px-5 sm:py-2 sm:text-2xl ${
            isUrgent
              ? 'animate-pulse border-rose-400/60 bg-rose-500/30 text-rose-100'
              : 'border-white/20 bg-white/10 text-white'
          }`}
        >
          {formattedTime}
        </div>

        <button
          type="button"
          onClick={onPause}
          disabled={!isPlaying}
          aria-label="Pause game"
          className="inline-flex cursor-pointer items-center justify-center rounded-2xl border border-white/20 bg-white/10 p-2.5 text-white backdrop-blur transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50 sm:p-3"
        >
          <Pause className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
        </button>
      </header>

      {/* Center Giant Card */}
      <section className="relative flex flex-1 items-center justify-center px-6 py-4 text-center">
        {activeFlash && (
          <div
            role="status"
            aria-live="assertive"
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/15"
          >
            <span className="rounded-3xl border-4 border-white/80 bg-black/35 px-10 py-5 text-5xl font-black tracking-widest text-white uppercase shadow-2xl backdrop-blur-sm sm:text-7xl">
              {activeFlash.outcome === 'correct' ? 'CORRECT!' : 'PASS!'}
            </span>
          </div>
        )}

        <h1
          data-testid="current-card"
          className={`max-w-5xl leading-[1.08] font-black tracking-tight text-balance drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)] ${cardTextClass}`}
        >
          {currentCard ?? 'No more cards!'}
        </h1>
      </section>

      {/* Bottom Tap Fallback Buttons */}
      <footer className="relative z-10 grid w-full grid-cols-2 gap-3 px-4 pb-4 sm:gap-4 sm:px-6 sm:pb-6">
        <button
          type="button"
          onClick={() => onAnswer('pass')}
          disabled={!isPlaying || currentCard === null}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-3xl border-2 py-4 text-lg font-black tracking-wider uppercase transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:py-5 sm:text-2xl ${
            controlsMode === 'tap'
              ? 'border-amber-300/70 bg-amber-500/80 text-slate-950 shadow-lg shadow-amber-900/40 hover:bg-amber-400'
              : 'border-amber-400/40 bg-amber-500/20 text-amber-100 hover:bg-amber-500/35'
          }`}
        >
          <SkipForward className="h-6 w-6" aria-hidden="true" />
          Pass
        </button>

        <button
          type="button"
          onClick={() => onAnswer('correct')}
          disabled={!isPlaying || currentCard === null}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-3xl border-2 py-4 text-lg font-black tracking-wider uppercase transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:py-5 sm:text-2xl ${
            controlsMode === 'tap'
              ? 'border-emerald-300/70 bg-emerald-500/85 text-slate-950 shadow-lg shadow-emerald-900/40 hover:bg-emerald-400'
              : 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35'
          }`}
        >
          <Check className="h-6 w-6" aria-hidden="true" />
          Correct
        </button>
      </footer>

      {/* Paused Overlay */}
      {isPaused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game paused"
          className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-md"
        >
          <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-3xl border border-white/20 bg-slate-900/95 p-7 text-center shadow-2xl">
            <div className="space-y-1">
              <h2 className="text-3xl font-black tracking-tight text-white">
                Paused
              </h2>
              <p className="text-sm font-semibold text-slate-400">
                {correctCount} correct · {passCount} passed · {formattedTime} left
              </p>
            </div>

            <div className="flex w-full flex-col gap-3">
              <button
                type="button"
                onClick={onResume}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-base font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 py-3 text-sm font-bold text-white transition hover:bg-white/20"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Restart
              </button>
              <button
                type="button"
                onClick={onQuit}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-rose-400/30 bg-rose-500/15 py-3 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                Quit to Home
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
