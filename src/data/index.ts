/**
 * STUB BARREL (T1) — Implemented in T3 (branch: feat/decks-audio).
 *
 * Strict boundary rules:
 * - Zero React, Capacitor, src/engine/, or src/components/ imports.
 * - Import shared contracts exclusively from ../types.
 */

import type {
  CreateDeckInput,
  Deck,
  DeckStore,
  SoundEffect,
  SoundPlayer,
  UpdateDeckInput,
} from '../types';

export const STORAGE_KEY_CUSTOM_DECKS = 'headsup.customDecks.v1';

export const BUILT_IN_DECKS: readonly Deck[] = [];

export function listDecks(_storage?: Storage | null): Deck[] {
  return [...BUILT_IN_DECKS];
}

export function getDeck(
  id: string,
  storage?: Storage | null,
): Deck | undefined {
  return listDecks(storage).find((deck) => deck.id === id);
}

export function createCustomDeck(
  input: CreateDeckInput,
  _storage?: Storage | null,
): Deck {
  return {
    id: `custom-${Date.now()}`,
    title: input.title,
    description: input.description ?? '',
    category: input.category ?? 'custom',
    accentColor: input.accentColor ?? '#8b5cf6',
    icon: input.icon ?? '✨',
    cards: [...input.cards],
    isCustom: true,
    updatedAt: Date.now(),
  };
}

export function updateCustomDeck(
  _id: string,
  _input: UpdateDeckInput,
  _storage?: Storage | null,
): Deck | undefined {
  return undefined;
}

export function deleteCustomDeck(
  _id: string,
  _storage?: Storage | null,
): boolean {
  return false;
}

export const deckStore: DeckStore = {
  listDecks,
  getDeck,
  createCustomDeck,
  updateCustomDeck,
  deleteCustomDeck,
};

export function createSoundPlayer(options?: {
  initialMuted?: boolean;
}): SoundPlayer {
  let muted = options?.initialMuted ?? false;
  return {
    play(_effect: SoundEffect): void {
      // No-op stub; implemented with Web Audio API in T3.
    },
    async unlock(): Promise<void> {
      // No-op stub.
    },
    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
    },
    isMuted(): boolean {
      return muted;
    },
  };
}
