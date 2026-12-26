import {
  CheckCircle2,
  Home,
  RotateCcw,
  SkipForward,
  Trophy,
} from 'lucide-react';
import type { GameSummary } from '../types';

export interface SummaryScreenProps {
  summary: GameSummary;
  onReplay: () => void;
  onHome: () => void;
}

export function SummaryScreen({
  summary,
  onReplay,
  onHome,
}: SummaryScreenProps) {
  const accuracyPct = Math.round(summary.accuracy * 100);

  return (
    <main className="h-full w-full overflow-y-auto bg-gradient-to-br from-indigo-950 via-slate-900 to-fuchsia-950 text-white">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Header */}
        <header className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-amber-300/40 bg-amber-400/20 text-amber-300 shadow-lg shadow-amber-900/40">
            <Trophy className="h-9 w-9" aria-hidden="true" />
          </div>
          <span className="rounded-full bg-white/10 px-3.5 py-1 text-xs font-bold tracking-wider text-amber-200 uppercase">
            {summary.deckTitle}
          </span>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
            Round Complete!
          </h1>
        </header>

        {/* Stats Grid */}
        <section
          aria-label="Round statistics"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
        >
          <div className="rounded-3xl border border-emerald-400/30 bg-emerald-500/15 p-4 text-center backdrop-blur">
            <p className="text-xs font-bold tracking-wider text-emerald-200 uppercase">
              Score
            </p>
            <p className="mt-1 text-4xl font-black tabular-nums text-emerald-300">
              {summary.score}
            </p>
          </div>

          <div className="rounded-3xl border border-amber-400/30 bg-amber-500/15 p-4 text-center backdrop-blur">
            <p className="text-xs font-bold tracking-wider text-amber-200 uppercase">
              Passed
            </p>
            <p className="mt-1 text-4xl font-black tabular-nums text-amber-300">
              {summary.passed}
            </p>
          </div>

          <div className="rounded-3xl border border-white/15 bg-white/10 p-4 text-center backdrop-blur">
            <p className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Answered
            </p>
            <p className="mt-1 text-4xl font-black tabular-nums text-white">
              {summary.totalAnswered}
            </p>
          </div>

          <div className="rounded-3xl border border-cyan-400/30 bg-cyan-500/15 p-4 text-center backdrop-blur">
            <p className="text-xs font-bold tracking-wider text-cyan-200 uppercase">
              Accuracy
            </p>
            <p className="mt-1 text-4xl font-black tabular-nums text-cyan-300">
              {accuracyPct}%
            </p>
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-6 py-4 text-base font-extrabold text-slate-950 shadow-lg shadow-emerald-900/40 transition hover:brightness-110 active:scale-[0.98]"
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
            Replay Deck
          </button>
          <button
            type="button"
            onClick={onHome}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 py-4 text-base font-extrabold text-white transition hover:bg-white/20 active:scale-[0.98]"
          >
            <Home className="h-5 w-5" aria-hidden="true" />
            Change Deck
          </button>
        </div>

        {/* Breakdown List */}
        <section
          aria-label="Card breakdown"
          className="rounded-3xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-md"
        >
          <h2 className="mb-3 text-base font-extrabold tracking-tight text-white/90 sm:text-lg">
            Card Breakdown
          </h2>

          {summary.results.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/15 bg-slate-950/30 px-4 py-8 text-center text-sm font-medium text-slate-300">
              No cards answered this round — give it another go!
            </p>
          ) : (
            <ul className="space-y-2">
              {summary.results.map((item, idx) => {
                const isCorrect = item.outcome === 'correct';
                return (
                  <li
                    key={`${idx}-${item.card}`}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                      isCorrect
                        ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-50'
                        : 'border-amber-400/25 bg-amber-500/10 text-amber-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-bold">
                      {isCorrect ? (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <SkipForward
                          className="h-5 w-5 shrink-0 text-amber-400"
                          aria-hidden="true"
                        />
                      )}
                      {item.card}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold tracking-wider uppercase ${
                        isCorrect
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : 'bg-amber-500/25 text-amber-200'
                      }`}
                    >
                      {isCorrect ? 'Correct' : 'Pass'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
