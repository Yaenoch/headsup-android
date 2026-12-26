import {
  Clock,
  Hand,
  Pencil,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ROUND_DURATION_OPTIONS,
  type Deck,
  type GameConfig,
} from '../types';

export interface HomeScreenProps {
  decks: Deck[];
  config: GameConfig;
  motionAvailable?: boolean;
  onSelectDeck: (deck: Deck) => void;
  onUpdateConfig: (patch: Partial<GameConfig>) => void;
  onNewDeck: () => void;
  onEditDeck: (deck: Deck) => void;
}

export function HomeScreen({
  decks,
  config,
  motionAvailable = true,
  onSelectDeck,
  onUpdateConfig,
  onNewDeck,
  onEditDeck,
}: HomeScreenProps) {
  return (
    <main className="h-full w-full overflow-y-auto bg-gradient-to-br from-indigo-950 via-slate-900 to-fuchsia-950 text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-xs font-bold tracking-[0.2em] text-amber-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Party Mode
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
              Heads Up! <span className="bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-300 bg-clip-text text-transparent">Party</span>
            </h1>
            <p className="max-w-xl text-sm text-slate-300 sm:text-base">
              Pick a deck, hold the phone to your forehead, and guess the card before time runs out!
            </p>
          </div>

          <button
            type="button"
            onClick={onNewDeck}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-amber-500 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-fuchsia-900/40 transition hover:brightness-110 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Deck
          </button>
        </header>

        {/* Controls Bar */}
        <section
          aria-label="Game settings"
          className="flex flex-col gap-4 rounded-3xl border border-white/15 bg-white/5 p-4 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between"
        >
          {/* Round Duration */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-bold tracking-wider text-slate-300 uppercase">
              <Clock className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              Timer
            </span>
            <div
              role="group"
              aria-label="Round duration"
              className="flex flex-wrap gap-1.5"
            >
              {ROUND_DURATION_OPTIONS.map((sec) => {
                const active = config.roundDurationSec === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateConfig({ roundDurationSec: sec })}
                    className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-extrabold transition sm:text-sm ${
                      active
                        ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/30'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {sec}s
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Controls mode"
              className="inline-flex rounded-xl bg-white/10 p-1"
            >
              <button
                type="button"
                aria-pressed={config.controlsMode === 'tilt'}
                onClick={() => onUpdateConfig({ controlsMode: 'tilt' })}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
                  config.controlsMode === 'tilt'
                    ? 'bg-violet-500 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                Tilt
              </button>
              <button
                type="button"
                aria-pressed={config.controlsMode === 'tap'}
                onClick={() => onUpdateConfig({ controlsMode: 'tap' })}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
                  config.controlsMode === 'tap'
                    ? 'bg-violet-500 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Hand className="h-4 w-4" aria-hidden="true" />
                Tap
              </button>
            </div>

            <button
              type="button"
              aria-pressed={config.soundEnabled}
              aria-label={config.soundEnabled ? 'Disable sound' : 'Enable sound'}
              onClick={() =>
                onUpdateConfig({ soundEnabled: !config.soundEnabled })
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                config.soundEnabled
                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30'
                  : 'bg-white/10 text-slate-400 hover:bg-white/15'
              }`}
            >
              {config.soundEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
              Sound
            </button>

            <button
              type="button"
              aria-pressed={config.hapticsEnabled}
              aria-label={
                config.hapticsEnabled ? 'Disable haptics' : 'Enable haptics'
              }
              onClick={() =>
                onUpdateConfig({ hapticsEnabled: !config.hapticsEnabled })
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                config.hapticsEnabled
                  ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40 hover:bg-amber-500/30'
                  : 'bg-white/10 text-slate-400 hover:bg-white/15'
              }`}
            >
              {config.hapticsEnabled ? (
                <Vibrate className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VibrateOff className="h-4 w-4" aria-hidden="true" />
              )}
              Haptics
            </button>
          </div>
        </section>

        {config.controlsMode === 'tilt' && !motionAvailable && (
          <p className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-200 sm:text-sm">
            Device motion sensor is unavailable in this browser. You can still play using the on-screen tap buttons or arrow keys!
          </p>
        )}

        {/* Decks Grid */}
        <section aria-label="Choose a deck" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight text-white/90 sm:text-xl">
              Choose a Deck
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              {decks.length} {decks.length === 1 ? 'deck' : 'decks'}
            </span>
          </div>

          {decks.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-white/20 bg-white/5 px-6 py-12 text-center">
              <p className="text-base font-bold text-slate-200">
                No decks yet!
              </p>
              <p className="max-w-sm text-sm text-slate-400">
                Create your first custom deck to get the party started.
              </p>
              <button
                type="button"
                onClick={onNewDeck}
                className="mt-1 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-400"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Custom Deck
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {decks.map((deck) => (
                <article
                  key={deck.id}
                  className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-white/[0.07] shadow-xl backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.11]"
                >
                  <div
                    className="h-2 w-full"
                    style={{ backgroundColor: deck.accentColor }}
                    aria-hidden="true"
                  />

                  {deck.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditDeck(deck);
                      }}
                      aria-label={`Edit ${deck.title}`}
                      className="absolute top-5 right-4 z-10 inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/20 bg-slate-950/70 px-2.5 py-1.5 text-xs font-bold text-slate-100 backdrop-blur transition hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectDeck(deck)}
                    disabled={deck.cards.length === 0}
                    className="flex h-full w-full cursor-pointer flex-col items-start gap-4 p-5 text-left disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="flex w-full items-center gap-3 pr-16">
                      <span
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl shadow-inner"
                        style={{
                          backgroundColor: `${deck.accentColor}33`,
                          border: `1px solid ${deck.accentColor}66`,
                        }}
                        aria-hidden="true"
                      >
                        {deck.icon}
                      </span>
                      <div className="min-w-0">
                        {deck.isCustom && (
                          <span className="mb-1 inline-block rounded-full bg-fuchsia-500/25 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-fuchsia-200 uppercase">
                            Custom
                          </span>
                        )}
                        <h3 className="truncate text-lg font-black text-white sm:text-xl">
                          {deck.title}
                        </h3>
                      </div>
                    </div>

                    <p className="line-clamp-2 flex-1 text-sm text-slate-300">
                      {deck.description || 'Tap to jump right into this deck!'}
                    </p>

                    <div className="flex w-full items-center justify-between border-t border-white/10 pt-3">
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-slate-200">
                        {deck.cards.length}{' '}
                        {deck.cards.length === 1 ? 'card' : 'cards'}
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 text-sm font-extrabold transition group-hover:translate-x-0.5"
                        style={{ color: deck.accentColor }}
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        Play
                      </span>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
