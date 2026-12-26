import {
  ArrowDown,
  ArrowUp,
  Hand,
  Smartphone,
  X,
} from 'lucide-react';
import type { ControlsMode } from '../types';

export interface CountdownScreenProps {
  deckTitle: string;
  countdownRemainingSec: number;
  controlsMode: ControlsMode;
  onCancel: () => void;
}

export function CountdownScreen({
  deckTitle,
  countdownRemainingSec,
  controlsMode,
  onCancel,
}: CountdownScreenProps) {
  const displayNumber =
    countdownRemainingSec > 0 ? String(countdownRemainingSec) : 'GO!';

  return (
    <main className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950 px-6 py-6 text-center text-white select-none">
      {/* Top Bar */}
      <header className="flex w-full max-w-4xl items-center justify-between gap-4">
        <span className="truncate rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-extrabold tracking-wide text-amber-200 backdrop-blur">
          {deckTitle}
        </span>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel round"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/20"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          Cancel
        </button>
      </header>

      {/* Center Hero */}
      <section className="flex flex-col items-center gap-4">
        <div className="flex items-center gap-3 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-cyan-200">
          <Smartphone
            className="h-6 w-6 rotate-90 animate-pulse"
            aria-hidden="true"
          />
          <span className="text-xs font-extrabold tracking-[0.2em] uppercase sm:text-sm">
            Place Phone on Forehead
          </span>
        </div>

        <div
          key={displayNumber}
          aria-live="assertive"
          className="animate-bounce text-[clamp(6rem,26vw,13rem)] leading-none font-black tracking-tighter text-transparent bg-gradient-to-b from-amber-200 via-yellow-300 to-fuchsia-400 bg-clip-text drop-shadow-[0_12px_32px_rgba(245,158,11,0.45)]"
        >
          {displayNumber}
        </div>

        <p className="text-sm font-semibold text-slate-200 sm:text-base">
          Face the screen toward your friends in landscape mode
        </p>
      </section>

      {/* Control Hints */}
      <footer className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:gap-4">
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-amber-100 backdrop-blur">
          {controlsMode === 'tilt' ? (
            <ArrowUp className="h-6 w-6 shrink-0 text-amber-300" aria-hidden="true" />
          ) : (
            <Hand className="h-6 w-6 shrink-0 text-amber-300" aria-hidden="true" />
          )}
          <div className="text-left">
            <p className="text-xs font-extrabold tracking-wider text-amber-300 uppercase">
              {controlsMode === 'tilt' ? 'Tilt Up' : 'Tap Pass'}
            </p>
            <p className="text-sm font-black">Pass Card</p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-emerald-100 backdrop-blur">
          {controlsMode === 'tilt' ? (
            <ArrowDown className="h-6 w-6 shrink-0 text-emerald-300" aria-hidden="true" />
          ) : (
            <Hand className="h-6 w-6 shrink-0 text-emerald-300" aria-hidden="true" />
          )}
          <div className="text-left">
            <p className="text-xs font-extrabold tracking-wider text-emerald-300 uppercase">
              {controlsMode === 'tilt' ? 'Tilt Down' : 'Tap Correct'}
            </p>
            <p className="text-sm font-black">Got It!</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
