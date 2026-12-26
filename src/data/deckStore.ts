import type {
  CreateDeckInput,
  Deck,
  DeckCategory,
  DeckStore,
  UpdateDeckInput,
} from '../types';
import { BUILT_IN_DECKS } from './builtInDecks';

export const STORAGE_KEY_CUSTOM_DECKS = 'headsup.customDecks.v1';

const DEFAULT_CATEGORY: DeckCategory = 'custom';
const DEFAULT_ACCENT_COLOR = '#8b5cf6';
const DEFAULT_ICON = '✨';

const BUILT_IN_DECK_IDS: ReadonlySet<string> = new Set(
  BUILT_IN_DECKS.map((deck) => deck.id),
);

let idCounter = 0;

function resolveStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) {
    return storage;
  }
  try {
    return typeof globalThis.localStorage !== 'undefined'
      ? globalThis.localStorage
      : null;
  } catch {
    return null;
  }
}

function normalizeCards(cards: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of cards) {
    if (typeof raw !== 'string') {
      continue;
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    normalized.push(trimmed);
  }

  return normalized;
}

function cloneDeck(deck: Deck): Deck {
  return {
    ...deck,
    cards: [...deck.cards],
  };
}

function sanitizeStoredDeck(
  value: unknown,
  seenIds: Set<string>,
): Deck | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const id = typeof record.id === 'string' ? record.id.trim() : '';
  const title = typeof record.title === 'string' ? record.title.trim() : '';

  if (id.length === 0 || title.length === 0) {
    return null;
  }
  if (BUILT_IN_DECK_IDS.has(id) || seenIds.has(id)) {
    return null;
  }
  if (!Array.isArray(record.cards)) {
    return null;
  }

  const cards = normalizeCards(record.cards);
  if (cards.length === 0) {
    return null;
  }

  const description =
    typeof record.description === 'string' ? record.description.trim() : '';
  const category =
    typeof record.category === 'string' && record.category.trim().length > 0
      ? (record.category.trim() as DeckCategory)
      : DEFAULT_CATEGORY;
  const accentColor =
    typeof record.accentColor === 'string' &&
    record.accentColor.trim().length > 0
      ? record.accentColor.trim()
      : DEFAULT_ACCENT_COLOR;
  const icon =
    typeof record.icon === 'string' && record.icon.trim().length > 0
      ? record.icon.trim()
      : DEFAULT_ICON;
  const updatedAt =
    typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
      ? record.updatedAt
      : undefined;

  seenIds.add(id);

  const deck: Deck = {
    id,
    title,
    description,
    category,
    accentColor,
    icon,
    cards,
    isCustom: true,
  };
  if (updatedAt !== undefined) {
    deck.updatedAt = updatedAt;
  }
  return deck;
}

function readCustomDecks(storage: Storage | null): Deck[] {
  if (!storage) {
    return [];
  }

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY_CUSTOM_DECKS);
  } catch {
    return [];
  }

  if (!raw) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  const seenIds = new Set<string>();
  const decks: Deck[] = [];
  for (const entry of parsed) {
    const deck = sanitizeStoredDeck(entry, seenIds);
    if (deck) {
      decks.push(deck);
    }
  }
  return decks;
}

function writeCustomDecks(
  storage: Storage | null,
  decks: readonly Deck[],
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(STORAGE_KEY_CUSTOM_DECKS, JSON.stringify(decks));
  } catch {
    // Swallow QuotaExceededError and storage access errors safely.
  }
}

function generateCustomDeckId(
  existingIds: ReadonlySet<string>,
  now: number,
): string {
  let candidate = `custom-${now}-${++idCounter}`;
  while (existingIds.has(candidate)) {
    candidate = `custom-${now}-${++idCounter}`;
  }
  return candidate;
}

export function listDecks(storage?: Storage | null): Deck[] {
  const resolved = resolveStorage(storage);
  return [
    ...BUILT_IN_DECKS.map(cloneDeck),
    ...readCustomDecks(resolved).map(cloneDeck),
  ];
}

export function getDeck(
  id: string,
  storage?: Storage | null,
): Deck | undefined {
  return listDecks(storage).find((deck) => deck.id === id);
}

export function createCustomDeck(
  input: CreateDeckInput,
  storage?: Storage | null,
): Deck {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length === 0) {
    throw new Error('Deck title must not be empty.');
  }

  if (!Array.isArray(input.cards)) {
    throw new Error('Deck must include at least one card.');
  }
  const cards = normalizeCards(input.cards);
  if (cards.length === 0) {
    throw new Error('Deck must include at least one non-empty card.');
  }

  const resolved = resolveStorage(storage);
  const existing = readCustomDecks(resolved);
  const existingIds = new Set<string>(BUILT_IN_DECK_IDS);
  for (const deck of existing) {
    existingIds.add(deck.id);
  }

  const now = Date.now();
  const newDeck: Deck = {
    id: generateCustomDeckId(existingIds, now),
    title,
    description:
      typeof input.description === 'string' ? input.description.trim() : '',
    category:
      typeof input.category === 'string' && input.category.trim().length > 0
        ? (input.category.trim() as DeckCategory)
        : DEFAULT_CATEGORY,
    accentColor:
      typeof input.accentColor === 'string' &&
      input.accentColor.trim().length > 0
        ? input.accentColor.trim()
        : DEFAULT_ACCENT_COLOR,
    icon:
      typeof input.icon === 'string' && input.icon.trim().length > 0
        ? input.icon.trim()
        : DEFAULT_ICON,
    cards,
    isCustom: true,
    updatedAt: now,
  };

  writeCustomDecks(resolved, [...existing, newDeck]);
  return cloneDeck(newDeck);
}

export function updateCustomDeck(
  id: string,
  input: UpdateDeckInput,
  storage?: Storage | null,
): Deck | undefined {
  if (BUILT_IN_DECK_IDS.has(id)) {
    return undefined;
  }

  const resolved = resolveStorage(storage);
  const existing = readCustomDecks(resolved);
  const index = existing.findIndex((deck) => deck.id === id);
  if (index === -1) {
    return undefined;
  }

  const current = existing[index];
  let title = current.title;
  if (input.title !== undefined) {
    const trimmedTitle =
      typeof input.title === 'string' ? input.title.trim() : '';
    if (trimmedTitle.length === 0) {
      throw new Error('Deck title must not be empty.');
    }
    title = trimmedTitle;
  }

  let cards = current.cards;
  if (input.cards !== undefined) {
    if (!Array.isArray(input.cards)) {
      throw new Error('Deck must include at least one card.');
    }
    const normalized = normalizeCards(input.cards);
    if (normalized.length === 0) {
      throw new Error('Deck must include at least one non-empty card.');
    }
    cards = normalized;
  }

  const updated: Deck = {
    ...current,
    title,
    description:
      input.description !== undefined
        ? input.description.trim()
        : current.description,
    category:
      input.category !== undefined
        ? ((input.category.trim() || DEFAULT_CATEGORY) as DeckCategory)
        : current.category,
    accentColor:
      input.accentColor !== undefined
        ? input.accentColor.trim() || DEFAULT_ACCENT_COLOR
        : current.accentColor,
    icon:
      input.icon !== undefined
        ? input.icon.trim() || DEFAULT_ICON
        : current.icon,
    cards,
    isCustom: true,
    updatedAt: Date.now(),
  };

  const nextDecks = [...existing];
  nextDecks[index] = updated;
  writeCustomDecks(resolved, nextDecks);
  return cloneDeck(updated);
}

export function deleteCustomDeck(
  id: string,
  storage?: Storage | null,
): boolean {
  if (BUILT_IN_DECK_IDS.has(id)) {
    return false;
  }

  const resolved = resolveStorage(storage);
  const existing = readCustomDecks(resolved);
  const nextDecks = existing.filter((deck) => deck.id !== id);
  if (nextDecks.length === existing.length) {
    return false;
  }

  writeCustomDecks(resolved, nextDecks);
  return true;
}

export const deckStore: DeckStore = {
  listDecks,
  getDeck,
  createCustomDeck,
  updateCustomDeck,
  deleteCustomDeck,
};
