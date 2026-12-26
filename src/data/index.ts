/**
 * Public barrel for T3 (built-in decks, custom deck CRUD store, Web Audio SFX).
 *
 * Strict boundary rules:
 * - Zero React, Capacitor, src/engine/, or src/components/ imports.
 * - Import shared contracts exclusively from ../types.
 */

export { BUILT_IN_DECKS } from './builtInDecks';
export {
  STORAGE_KEY_CUSTOM_DECKS,
  createCustomDeck,
  deckStore,
  deleteCustomDeck,
  getDeck,
  listDecks,
  updateCustomDeck,
} from './deckStore';
export { createSoundPlayer } from './soundPlayer';
