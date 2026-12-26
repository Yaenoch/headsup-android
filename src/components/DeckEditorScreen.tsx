import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Save,
  Trash2,
} from 'lucide-react';
import type { CreateDeckInput, Deck } from '../types';

export interface DeckEditorScreenProps {
  /** Existing deck to edit, or null/undefined when creating a new deck. */
  deck?: Deck | null;
  onSave: (input: CreateDeckInput, existingId?: string) => void;
  onCancel: () => void;
  onDelete?: (deckId: string) => void;
}

const EMOJI_OPTIONS = [
  '🎬',
  '🦁',
  '🚀',
  '🎭',
  '🍕',
  '✈️',
  '🎵',
  '🎮',
  '⚡',
  '🎉',
  '🧠',
  '✨',
] as const;

const ACCENT_OPTIONS = [
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#3b82f6',
  '#a855f7',
] as const;

function parseCardsText(raw: string): {
  validCount: number;
  uniqueCards: string[];
  duplicateCount: number;
} {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const seen = new Set<string>();
  const uniqueCards: string[] = [];
  for (const line of lines) {
    const key = line.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueCards.push(line);
    }
  }
  return {
    validCount: lines.length,
    uniqueCards,
    duplicateCount: lines.length - uniqueCards.length,
  };
}

export function DeckEditorScreen({
  deck,
  onSave,
  onCancel,
  onDelete,
}: DeckEditorScreenProps) {
  const isEditing = Boolean(deck?.isCustom);

  const [title, setTitle] = useState(deck?.title ?? '');
  const [description, setDescription] = useState(deck?.description ?? '');
  const [icon, setIcon] = useState(deck?.icon ?? '✨');
  const [accentColor, setAccentColor] = useState(
    deck?.accentColor ?? ACCENT_OPTIONS[0],
  );
  const [cardsText, setCardsText] = useState(
    deck?.cards ? deck.cards.join('\n') : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const cardStats = useMemo(() => parseCardsText(cardsText), [cardsText]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter a deck title.');
      return;
    }
    if (cardStats.uniqueCards.length === 0) {
      setError('Please add at least one card (one per line).');
      return;
    }
    setError(null);
    onSave(
      {
        title: trimmedTitle,
        description: description.trim(),
        category: deck?.category ?? 'custom',
        accentColor,
        icon,
        cards: cardStats.uniqueCards,
      },
      isEditing ? deck?.id : undefined,
    );
  };

  return (
    <main className="h-full w-full overflow-y-auto bg-gradient-to-br from-indigo-950 via-slate-900 to-fuchsia-950 text-white">
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <header className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-sm font-bold text-slate-100 transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <h1 className="text-xl font-black tracking-tight sm:text-2xl">
            {isEditing ? 'Edit Custom Deck' : 'Create Custom Deck'}
          </h1>
          <div className="w-20" aria-hidden="true" />
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-5 rounded-3xl border border-white/15 bg-white/[0.06] p-5 shadow-2xl backdrop-blur-md sm:p-6"
        >
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-2xl border border-rose-400/40 bg-rose-500/20 px-4 py-3 text-sm font-semibold text-rose-100"
            >
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />
              {error}
            </div>
          )}

          {/* Preview badge */}
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/40 p-3.5">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
              style={{
                backgroundColor: `${accentColor}33`,
                border: `2px solid ${accentColor}`,
              }}
              aria-hidden="true"
            >
              {icon}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-black text-white">
                {title.trim() || 'Your Deck Title'}
              </p>
              <p className="truncate text-xs text-slate-400">
                {cardStats.uniqueCards.length}{' '}
                {cardStats.uniqueCards.length === 1 ? 'card' : 'cards'} ready
              </p>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="deck-title"
              className="block text-xs font-bold tracking-wider text-slate-300 uppercase"
            >
              Title
            </label>
            <input
              id="deck-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Inside Jokes"
              maxLength={48}
              className="w-full rounded-2xl border border-white/15 bg-slate-950/60 px-4 py-3 text-base font-semibold text-white placeholder-slate-500 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/30"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="deck-description"
              className="block text-xs font-bold tracking-wider text-slate-300 uppercase"
            >
              Description <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="deck-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A short tagline for your friends"
              maxLength={120}
              className="w-full rounded-2xl border border-white/15 bg-slate-950/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/30"
            />
          </div>

          {/* Emoji Picker */}
          <div className="space-y-2">
            <span className="block text-xs font-bold tracking-wider text-slate-300 uppercase">
              Icon
            </span>
            <div className="flex flex-wrap gap-2">
              {EMOJI_OPTIONS.map((emoji) => {
                const active = icon === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Select icon ${emoji}`}
                    onClick={() => setIcon(emoji)}
                    className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-2xl transition ${
                      active
                        ? 'scale-105 bg-white/25 ring-2 ring-amber-300'
                        : 'bg-white/10 hover:bg-white/20'
                    }`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color Picker */}
          <div className="space-y-2">
            <span className="block text-xs font-bold tracking-wider text-slate-300 uppercase">
              Accent Color
            </span>
            <div className="flex flex-wrap gap-2.5">
              {ACCENT_OPTIONS.map((hex) => {
                const active = accentColor.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Select accent color ${hex}`}
                    onClick={() => setAccentColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`h-9 w-9 cursor-pointer rounded-full transition ${
                      active
                        ? 'scale-110 ring-4 ring-white/80'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Cards Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="deck-cards"
                className="block text-xs font-bold tracking-wider text-slate-300 uppercase"
              >
                Cards (one per line)
              </label>
              <span className="text-xs font-semibold text-cyan-300">
                {cardStats.uniqueCards.length} unique
                {cardStats.duplicateCount > 0
                  ? ` (${cardStats.validCount} lines, ${cardStats.duplicateCount} dup)`
                  : ''}
              </span>
            </div>
            <textarea
              id="deck-cards"
              value={cardsText}
              onChange={(e) => {
                setCardsText(e.target.value);
                if (error) setError(null);
              }}
              rows={7}
              placeholder={'Moonwalking\nEspresso Shot\nKaraoke Queen\nLost Luggage'}
              className="w-full resize-y rounded-2xl border border-white/15 bg-slate-950/60 px-4 py-3 font-mono text-sm leading-relaxed text-white placeholder-slate-500 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/30"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              {isEditing && deck && onDelete && (
                confirmDelete ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onDelete(deck.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-rose-500"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="cursor-pointer rounded-xl bg-white/10 px-3.5 py-2.5 text-sm font-bold text-slate-200 hover:bg-white/20"
                    >
                      Keep
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete
                  </button>
                )
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="cursor-pointer rounded-2xl bg-white/10 px-5 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-900/40 transition hover:brightness-110 active:scale-[0.98]"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {isEditing ? 'Save Changes' : 'Save Deck'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
