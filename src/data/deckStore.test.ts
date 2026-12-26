import { describe, expect, it, vi } from 'vitest';
import {
  BUILT_IN_DECKS,
  STORAGE_KEY_CUSTOM_DECKS,
  createCustomDeck,
  deckStore,
  deleteCustomDeck,
  getDeck,
  listDecks,
  updateCustomDeck,
} from './index';

function createMemoryStorage(initial?: Record<string, string>): Storage {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('BUILT_IN_DECKS', () => {
  it('provides at least 6 decks covering all required categories', () => {
    expect(BUILT_IN_DECKS.length).toBeGreaterThanOrEqual(6);
    const categories = new Set(BUILT_IN_DECKS.map((deck) => deck.category));
    for (const required of [
      'movies',
      'animals',
      'tech',
      'charades',
      'food',
      'travel',
    ]) {
      expect(categories.has(required)).toBe(true);
    }
  });

  it('has unique ids, non-custom flags, valid metadata, and >= 18 unique non-empty cards per deck', () => {
    const ids = new Set<string>();
    for (const deck of BUILT_IN_DECKS) {
      expect(deck.isCustom).toBe(false);
      expect(deck.id.trim().length).toBeGreaterThan(0);
      expect(ids.has(deck.id)).toBe(false);
      ids.add(deck.id);

      expect(deck.title.trim().length).toBeGreaterThan(0);
      expect(deck.description.trim().length).toBeGreaterThan(0);
      expect(deck.accentColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(deck.icon.trim().length).toBeGreaterThan(0);
      expect(deck.cards.length).toBeGreaterThanOrEqual(18);

      const seenCards = new Set<string>();
      for (const card of deck.cards) {
        const trimmed = card.trim();
        expect(trimmed.length).toBeGreaterThan(0);
        expect(card).toBe(trimmed);
        const key = trimmed.toLowerCase();
        expect(seenCards.has(key)).toBe(false);
        seenCards.add(key);
      }
    }
  });
});

describe('deckStore CRUD lifecycle', () => {
  it('lists built-in decks and supports full create/read/update/delete', () => {
    const storage = createMemoryStorage();
    expect(listDecks(storage)).toHaveLength(BUILT_IN_DECKS.length);

    const created = createCustomDeck(
      {
        title: '  Family Inside Jokes  ',
        description: '  Only we know these!  ',
        accentColor: '#14b8a6',
        icon: '😂',
        cards: ['  Dad Joke ', 'Road Trip', 'dad joke', '', '   ', 'Pizza Night'],
      },
      storage,
    );

    expect(created.id).toMatch(/^custom-/);
    expect(created.isCustom).toBe(true);
    expect(created.category).toBe('custom');
    expect(created.title).toBe('Family Inside Jokes');
    expect(created.description).toBe('Only we know these!');
    expect(created.accentColor).toBe('#14b8a6');
    expect(created.icon).toBe('😂');
    expect(created.cards).toEqual(['Dad Joke', 'Road Trip', 'Pizza Night']);
    expect(typeof created.updatedAt).toBe('number');

    expect(listDecks(storage)).toHaveLength(BUILT_IN_DECKS.length + 1);
    expect(getDeck(created.id, storage)).toEqual(created);

    const updated = updateCustomDeck(
      created.id,
      {
        title: 'Updated Jokes',
        cards: ['  New Card  ', 'NEW CARD', 'Second Card'],
      },
      storage,
    );
    expect(updated).toBeDefined();
    expect(updated?.id).toBe(created.id);
    expect(updated?.title).toBe('Updated Jokes');
    expect(updated?.description).toBe('Only we know these!');
    expect(updated?.cards).toEqual(['New Card', 'Second Card']);
    expect(updated?.isCustom).toBe(true);
    expect(getDeck(created.id, storage)?.title).toBe('Updated Jokes');

    expect(deleteCustomDeck(created.id, storage)).toBe(true);
    expect(deleteCustomDeck(created.id, storage)).toBe(false);
    expect(getDeck(created.id, storage)).toBeUndefined();
    expect(listDecks(storage)).toHaveLength(BUILT_IN_DECKS.length);
  });

  it('assigns unique ids across rapid consecutive creates in the same millisecond', () => {
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    try {
      const storage = createMemoryStorage();
      const first = createCustomDeck({ title: 'One', cards: ['A'] }, storage);
      const second = createCustomDeck({ title: 'Two', cards: ['B'] }, storage);
      const third = createCustomDeck({ title: 'Three', cards: ['C'] }, storage);
      expect(new Set([first.id, second.id, third.id]).size).toBe(3);
      expect(listDecks(storage)).toHaveLength(BUILT_IN_DECKS.length + 3);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('exposes all 5 functions through the deckStore object', () => {
    const storage = createMemoryStorage();
    const deck = deckStore.createCustomDeck(
      { title: 'Pack', cards: ['Card 1'] },
      storage,
    );
    expect(deckStore.getDeck(deck.id, storage)?.title).toBe('Pack');
    expect(deckStore.listDecks(storage).some((d) => d.id === deck.id)).toBe(
      true,
    );
    expect(
      deckStore.updateCustomDeck(deck.id, { title: 'Pack 2' }, storage)?.title,
    ).toBe('Pack 2');
    expect(deckStore.deleteCustomDeck(deck.id, storage)).toBe(true);
  });

  it('protects built-in decks from update and delete', () => {
    const storage = createMemoryStorage();
    const builtIn = BUILT_IN_DECKS[0];

    expect(
      updateCustomDeck(builtIn.id, { title: 'Hacked' }, storage),
    ).toBeUndefined();
    expect(deleteCustomDeck(builtIn.id, storage)).toBe(false);
    expect(getDeck(builtIn.id, storage)?.title).toBe(builtIn.title);
    expect(storage.getItem(STORAGE_KEY_CUSTOM_DECKS)).toBeNull();
  });

  it('returns undefined when updating a non-existent custom deck', () => {
    const storage = createMemoryStorage();
    expect(
      updateCustomDeck('custom-missing', { title: 'Nope' }, storage),
    ).toBeUndefined();
  });

  it('returns clones so callers cannot mutate built-in decks', () => {
    const storage = createMemoryStorage();
    const originalFirstCard = BUILT_IN_DECKS[0].cards[0];
    const fetched = getDeck(BUILT_IN_DECKS[0].id, storage);
    expect(fetched).toBeDefined();
    fetched?.cards.push('Mutated');
    expect(BUILT_IN_DECKS[0].cards[0]).toBe(originalFirstCard);
    expect(BUILT_IN_DECKS[0].cards).not.toContain('Mutated');
  });
});

describe('deckStore validation', () => {
  it('throws when creating a deck with empty/whitespace title or no valid cards', () => {
    const storage = createMemoryStorage();
    expect(() =>
      createCustomDeck({ title: '   ', cards: ['Valid'] }, storage),
    ).toThrow();
    expect(() =>
      createCustomDeck({ title: 'Valid Title', cards: [] }, storage),
    ).toThrow();
    expect(() =>
      createCustomDeck({ title: 'Valid Title', cards: ['  ', ''] }, storage),
    ).toThrow();
  });

  it('throws when updating a deck with explicitly empty title or cards', () => {
    const storage = createMemoryStorage();
    const created = createCustomDeck(
      { title: 'Original', cards: ['Alpha'] },
      storage,
    );

    expect(() =>
      updateCustomDeck(created.id, { title: '   ' }, storage),
    ).toThrow();
    expect(() =>
      updateCustomDeck(created.id, { cards: [' ', ''] }, storage),
    ).toThrow();
    expect(getDeck(created.id, storage)?.title).toBe('Original');
    expect(getDeck(created.id, storage)?.cards).toEqual(['Alpha']);
  });
});

describe('deckStore resilience', () => {
  it('recovers gracefully from corrupt JSON and non-array payloads', () => {
    const corrupt = createMemoryStorage({
      [STORAGE_KEY_CUSTOM_DECKS]: '{not valid json',
    });
    expect(listDecks(corrupt)).toHaveLength(BUILT_IN_DECKS.length);

    const nonArray = createMemoryStorage({
      [STORAGE_KEY_CUSTOM_DECKS]: JSON.stringify({ oops: true }),
    });
    expect(listDecks(nonArray)).toHaveLength(BUILT_IN_DECKS.length);
  });

  it('skips malformed entries and built-in id collisions while keeping valid decks', () => {
    const payload = [
      null,
      'bad',
      { id: '', title: 'No ID', cards: ['A'] },
      { id: 'movies', title: 'Shadow Built-In', cards: ['X'] },
      { id: 'c1', title: 'No Cards', cards: ['   '] },
      { id: 'c2', title: 'Bad Cards', cards: 'not-array' },
      {
        id: 'c-valid',
        title: '  Good Deck  ',
        cards: ['One', 'one', 'Two'],
        isCustom: false,
      },
      { id: 'c-valid', title: 'Duplicate ID', cards: ['Ignored'] },
    ];
    const storage = createMemoryStorage({
      [STORAGE_KEY_CUSTOM_DECKS]: JSON.stringify(payload),
    });

    const decks = listDecks(storage);
    expect(decks).toHaveLength(BUILT_IN_DECKS.length + 1);
    const custom = getDeck('c-valid', storage);
    expect(custom).toBeDefined();
    expect(custom?.title).toBe('Good Deck');
    expect(custom?.cards).toEqual(['One', 'Two']);
    expect(custom?.isCustom).toBe(true);
    expect(getDeck('movies', storage)?.title).toBe(BUILT_IN_DECKS[0].title);
  });

  it('handles QuotaExceededError without crashing', () => {
    const fullStorage: Storage = {
      ...createMemoryStorage(),
      setItem() {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };

    const created = createCustomDeck(
      { title: 'Big Deck', cards: ['Card A'] },
      fullStorage,
    );
    expect(created.title).toBe('Big Deck');
    expect(created.cards).toEqual(['Card A']);
  });

  it('handles null storage and throwing globalThis.localStorage safely', () => {
    expect(listDecks(null)).toHaveLength(BUILT_IN_DECKS.length);
    const created = createCustomDeck(
      { title: 'Ephemeral', cards: ['One'] },
      null,
    );
    expect(created.isCustom).toBe(true);
    expect(updateCustomDeck(created.id, { title: 'Nope' }, null)).toBeUndefined();
    expect(deleteCustomDeck(created.id, null)).toBe(false);

    const originalDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      'localStorage',
    );
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    try {
      expect(listDecks()).toHaveLength(BUILT_IN_DECKS.length);
      expect(createCustomDeck({ title: 'Safe', cards: ['Ok'] }).title).toBe(
        'Safe',
      );
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
      } else {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      }
    }
  });
});
