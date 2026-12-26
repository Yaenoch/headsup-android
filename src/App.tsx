import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  CountdownScreen,
  DeckEditorScreen,
  GameScreen,
  HomeScreen,
  SummaryScreen,
  isMotionAvailable,
  lockLandscape,
  subscribeDeviceOrientation,
  triggerHaptic,
  unlockOrientation,
} from './components';
import { createSoundPlayer, deckStore } from './data';
import {
  createInitialGameState,
  createInitialTiltState,
  gameReducer,
  getGameSummary,
  stepTiltDetector,
} from './engine';
import {
  DEFAULT_GAME_CONFIG,
  type CardOutcome,
  type CreateDeckInput,
  type Deck,
  type GameConfig,
  type GamePhase,
  type MotionSubscription,
  type SoundPlayer,
  type TiltState,
} from './types';

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    createInitialGameState(DEFAULT_GAME_CONFIG),
  );
  const [config, setConfig] = useState<GameConfig>(() => ({
    ...DEFAULT_GAME_CONFIG,
  }));
  const [decks, setDecks] = useState<Deck[]>(() => deckStore.listDecks());
  const [editorState, setEditorState] = useState<{
    open: boolean;
    deck: Deck | null;
  }>({ open: false, deck: null });

  const motionAvailable = useMemo(() => isMotionAvailable(), []);
  const soundPlayerRef = useRef<SoundPlayer | null>(null);
  if (!soundPlayerRef.current) {
    soundPlayerRef.current = createSoundPlayer({
      initialMuted: !DEFAULT_GAME_CONFIG.soundEnabled,
    });
  }

  const activeDeckRef = useRef<Deck | null>(null);
  const tiltStateRef = useRef<TiltState>(createInitialTiltState());
  const prevFeedbackRef = useRef<{
    phase: GamePhase;
    countdownRemainingSec: number;
    lastOutcomeSeq: number;
    urgentSec: number;
  }>({
    phase: state.phase,
    countdownRemainingSec: state.countdownRemainingSec,
    lastOutcomeSeq: state.lastOutcomeSeq,
    urgentSec: 11,
  });
  const orientationLockedRef = useRef(false);

  // Keep sound player mute state synchronized with user preference.
  useEffect(() => {
    soundPlayerRef.current?.setMuted(!config.soundEnabled);
  }, [config.soundEnabled]);

  const playTapFeedback = useCallback(() => {
    const player = soundPlayerRef.current;
    if (player) {
      void player.unlock();
      player.play('buttonTap');
    }
    void triggerHaptic('tap', config.hapticsEnabled);
  }, [config.hapticsEnabled]);

  // Drive countdown and round timer ticks while active.
  useEffect(() => {
    if (state.phase !== 'countdown' && state.phase !== 'playing') {
      return;
    }

    let lastTick = nowMs();
    const tickType =
      state.phase === 'countdown' ? 'TICK_COUNTDOWN' : 'TICK_ROUND';

    const intervalId = window.setInterval(() => {
      const current = nowMs();
      const deltaMs = Math.max(0, current - lastTick);
      lastTick = current;
      if (deltaMs > 0) {
        dispatch({ type: tickType, deltaMs });
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [state.phase]);

  // Lock landscape during active rounds and unlock on home/summary.
  useEffect(() => {
    const shouldLock =
      state.phase === 'countdown' ||
      state.phase === 'playing' ||
      state.phase === 'paused';

    if (shouldLock && !orientationLockedRef.current) {
      orientationLockedRef.current = true;
      void lockLandscape();
    } else if (!shouldLock && orientationLockedRef.current) {
      orientationLockedRef.current = false;
      void unlockOrientation();
    }
  }, [state.phase]);

  // Release orientation lock on unmount just in case.
  useEffect(() => {
    return () => {
      if (orientationLockedRef.current) {
        orientationLockedRef.current = false;
        void unlockOrientation();
      }
    };
  }, []);

  // Subscribe to device orientation ONLY during 'playing' in tilt mode.
  useEffect(() => {
    if (state.phase !== 'playing' || state.config.controlsMode !== 'tilt') {
      return;
    }

    tiltStateRef.current = createInitialTiltState();
    let cancelled = false;
    let subscription: MotionSubscription | null = null;

    void subscribeDeviceOrientation((sample) => {
      if (cancelled) return;
      const result = stepTiltDetector(tiltStateRef.current, sample);
      tiltStateRef.current = result.state;
      if (result.action) {
        dispatch({
          type: 'ANSWER',
          outcome: result.action,
          timestampMs: sample.timestampMs,
        });
      }
    }).then((sub) => {
      if (cancelled) {
        void sub.stop();
      } else {
        subscription = sub;
      }
    });

    return () => {
      cancelled = true;
      if (subscription) {
        void subscription.stop();
        subscription = null;
      }
    };
  }, [state.phase, state.config.controlsMode]);

  // SFX & haptic cues driven by game state transitions.
  useEffect(() => {
    const prev = prevFeedbackRef.current;
    const player = soundPlayerRef.current;
    const hapticsOn = state.config.hapticsEnabled;

    if (state.phase === 'idle' || state.phase === 'countdown') {
      if (prev.phase !== state.phase) {
        prev.urgentSec = 11;
      }
    }

    if (state.phase === 'countdown' && state.countdownRemainingSec > 0) {
      if (
        prev.phase !== 'countdown' ||
        state.countdownRemainingSec < prev.countdownRemainingSec
      ) {
        player?.play('countdownTick');
        void triggerHaptic('countdown', hapticsOn);
      }
    }

    if (prev.phase === 'countdown' && state.phase === 'playing') {
      player?.play('roundStart');
      void triggerHaptic('countdown', hapticsOn);
      prev.urgentSec = 11;
    }

    if (
      state.lastOutcomeSeq > prev.lastOutcomeSeq &&
      state.lastOutcome !== null
    ) {
      player?.play(state.lastOutcome);
      void triggerHaptic(state.lastOutcome, hapticsOn);
    }

    if (state.phase === 'playing') {
      const secRemaining = Math.ceil(state.timeRemainingMs / 1000);
      if (
        secRemaining >= 1 &&
        secRemaining <= 10 &&
        secRemaining < prev.urgentSec
      ) {
        player?.play('tickUrgent');
        prev.urgentSec = secRemaining;
      }
    }

    if (prev.phase !== 'ended' && state.phase === 'ended') {
      player?.play('roundEnd');
      void triggerHaptic('roundEnd', hapticsOn);
    }

    prev.phase = state.phase;
    prev.countdownRemainingSec = state.countdownRemainingSec;
    prev.lastOutcomeSeq = state.lastOutcomeSeq;
  }, [
    state.phase,
    state.countdownRemainingSec,
    state.lastOutcome,
    state.lastOutcomeSeq,
    state.timeRemainingMs,
    state.config.hapticsEnabled,
  ]);

  const handleUpdateConfig = useCallback(
    (patch: Partial<GameConfig>) => {
      if (soundPlayerRef.current) {
        void soundPlayerRef.current.unlock();
        if (patch.soundEnabled === true) {
          soundPlayerRef.current.setMuted(false);
        }
        if (patch.soundEnabled !== false) {
          soundPlayerRef.current.play('buttonTap');
        }
      }
      const nextHaptics = patch.hapticsEnabled ?? config.hapticsEnabled;
      void triggerHaptic('tap', nextHaptics);
      setConfig((prev) => ({ ...prev, ...patch }));
    },
    [config.hapticsEnabled],
  );

  const startRoundForDeck = useCallback(
    (deck: Deck) => {
      if (deck.cards.length === 0) return;
      playTapFeedback();
      activeDeckRef.current = deck;
      setEditorState({ open: false, deck: null });
      dispatch({
        type: 'START_ROUND',
        deckId: deck.id,
        deckTitle: deck.title,
        cards: deck.cards,
        config,
      });
    },
    [config, playTapFeedback],
  );

  const handleNewDeck = useCallback(() => {
    playTapFeedback();
    setEditorState({ open: true, deck: null });
  }, [playTapFeedback]);

  const handleEditDeck = useCallback(
    (deck: Deck) => {
      playTapFeedback();
      setEditorState({ open: true, deck });
    },
    [playTapFeedback],
  );

  const handleCancelEditor = useCallback(() => {
    playTapFeedback();
    setEditorState({ open: false, deck: null });
  }, [playTapFeedback]);

  const handleSaveDeck = useCallback(
    (input: CreateDeckInput, existingId?: string) => {
      playTapFeedback();
      if (existingId) {
        deckStore.updateCustomDeck(existingId, input);
      } else {
        deckStore.createCustomDeck(input);
      }
      setDecks(deckStore.listDecks());
      setEditorState({ open: false, deck: null });
    },
    [playTapFeedback],
  );

  const handleDeleteDeck = useCallback(
    (deckId: string) => {
      playTapFeedback();
      deckStore.deleteCustomDeck(deckId);
      setDecks(deckStore.listDecks());
      setEditorState({ open: false, deck: null });
    },
    [playTapFeedback],
  );

  const handleAnswer = useCallback((outcome: CardOutcome) => {
    dispatch({ type: 'ANSWER', outcome });
  }, []);

  const handlePause = useCallback(() => {
    playTapFeedback();
    dispatch({ type: 'PAUSE' });
  }, [playTapFeedback]);

  const handleResume = useCallback(() => {
    playTapFeedback();
    dispatch({ type: 'RESUME' });
  }, [playTapFeedback]);

  const handleRestartOrReplay = useCallback(() => {
    const deck =
      (state.deckId ? deckStore.getDeck(state.deckId) : undefined) ??
      activeDeckRef.current;
    if (deck) {
      startRoundForDeck(deck);
    } else {
      playTapFeedback();
      dispatch({ type: 'RESET' });
    }
  }, [playTapFeedback, startRoundForDeck, state.deckId]);

  const handleGoHome = useCallback(() => {
    playTapFeedback();
    setEditorState({ open: false, deck: null });
    dispatch({ type: 'RESET' });
  }, [playTapFeedback]);

  if (state.phase === 'countdown') {
    return (
      <CountdownScreen
        deckTitle={state.deckTitle}
        countdownRemainingSec={state.countdownRemainingSec}
        controlsMode={state.config.controlsMode}
        onCancel={handleGoHome}
      />
    );
  }

  if (state.phase === 'playing' || state.phase === 'paused') {
    return (
      <GameScreen
        deckTitle={state.deckTitle}
        currentCard={state.currentCard}
        phase={state.phase}
        correctCount={state.correctCount}
        passCount={state.passCount}
        timeRemainingMs={state.timeRemainingMs}
        roundDurationMs={state.roundDurationMs}
        lastOutcome={state.lastOutcome}
        lastOutcomeSeq={state.lastOutcomeSeq}
        controlsMode={state.config.controlsMode}
        onAnswer={handleAnswer}
        onPause={handlePause}
        onResume={handleResume}
        onRestart={handleRestartOrReplay}
        onQuit={handleGoHome}
      />
    );
  }

  if (state.phase === 'ended') {
    const summary = getGameSummary(state);
    return (
      <SummaryScreen
        summary={summary}
        onReplay={handleRestartOrReplay}
        onHome={handleGoHome}
      />
    );
  }

  if (editorState.open) {
    return (
      <DeckEditorScreen
        deck={editorState.deck}
        onSave={handleSaveDeck}
        onCancel={handleCancelEditor}
        onDelete={handleDeleteDeck}
      />
    );
  }

  return (
    <HomeScreen
      decks={decks}
      config={config}
      motionAvailable={motionAvailable}
      onSelectDeck={startRoundForDeck}
      onUpdateConfig={handleUpdateConfig}
      onNewDeck={handleNewDeck}
      onEditDeck={handleEditDeck}
    />
  );
}
