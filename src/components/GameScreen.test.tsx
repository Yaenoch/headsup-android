// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameScreen, type GameScreenProps } from './GameScreen';

vi.mock('../engine', () => ({
  formatTimeRemaining(timeRemainingMs: number): string {
    const totalSec = Math.max(0, Math.ceil(timeRemainingMs / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}`;
  },
}));

function makeProps(overrides: Partial<GameScreenProps> = {}): GameScreenProps {
  return {
    deckTitle: 'Movies',
    currentCard: 'Inception',
    phase: 'playing',
    correctCount: 3,
    passCount: 1,
    timeRemainingMs: 45_000,
    roundDurationMs: 60_000,
    lastOutcome: null,
    lastOutcomeSeq: 0,
    controlsMode: 'tap',
    onAnswer: vi.fn(),
    onPause: vi.fn(),
    onResume: vi.fn(),
    onRestart: vi.fn(),
    onQuit: vi.fn(),
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('GameScreen', () => {
  it('renders current card, score badges, and formatted timer', () => {
    render(<GameScreen {...makeProps()} />);

    expect(screen.getByTestId('current-card')).toHaveTextContent('Inception');
    expect(screen.getByLabelText('Correct count: 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Pass count: 1')).toBeInTheDocument();
    const timer = screen.getByLabelText('Time remaining: 45');
    expect(timer).toHaveTextContent('45');
    expect(timer).toHaveAttribute('data-urgent', 'false');
  });

  it('highlights timer as urgent when 10 seconds or less remain', () => {
    render(<GameScreen {...makeProps({ timeRemainingMs: 8_200 })} />);
    const timer = screen.getByLabelText('Time remaining: 9');
    expect(timer).toHaveAttribute('data-urgent', 'true');
  });

  it('calls onAnswer when tap fallback buttons are clicked', () => {
    const onAnswer = vi.fn();
    render(<GameScreen {...makeProps({ onAnswer })} />);

    fireEvent.click(screen.getByRole('button', { name: /pass/i }));
    expect(onAnswer).toHaveBeenCalledWith('pass');

    fireEvent.click(screen.getByRole('button', { name: /correct/i }));
    expect(onAnswer).toHaveBeenCalledWith('correct');
  });

  it('supports keyboard shortcuts while playing', () => {
    const onAnswer = vi.fn();
    const onPause = vi.fn();
    render(<GameScreen {...makeProps({ onAnswer, onPause })} />);

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(onAnswer).toHaveBeenLastCalledWith('correct');

    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(onAnswer).toHaveBeenLastCalledWith('correct');

    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(onAnswer).toHaveBeenLastCalledWith('pass');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('renders pause overlay, ignores answer keys, and wires callbacks', () => {
    const onAnswer = vi.fn();
    const onResume = vi.fn();
    const onRestart = vi.fn();
    const onQuit = vi.fn();

    render(
      <GameScreen
        {...makeProps({
          phase: 'paused',
          onAnswer,
          onResume,
          onRestart,
          onQuit,
        })}
      />,
    );

    expect(
      screen.getByRole('dialog', { name: /game paused/i }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(onAnswer).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onResume).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /resume/i }));
    expect(onResume).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: /restart/i }));
    expect(onRestart).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /quit to home/i }));
    expect(onQuit).toHaveBeenCalledTimes(1);
  });

  it('triggers and re-triggers visual flash feedback on lastOutcomeSeq changes', () => {
    vi.useFakeTimers();
    const props = makeProps();
    const { rerender, container } = render(<GameScreen {...props} />);
    const root = container.querySelector('main');
    expect(root).toHaveAttribute('data-flash', 'none');

    rerender(
      <GameScreen
        {...makeProps({ lastOutcome: 'correct', lastOutcomeSeq: 1 })}
      />,
    );
    expect(root).toHaveAttribute('data-flash', 'correct');
    expect(root).toHaveAttribute('data-flash-seq', '1');
    expect(screen.getByRole('status')).toHaveTextContent('CORRECT!');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(root).toHaveAttribute('data-flash', 'none');

    // Re-trigger with same outcome and incremented seq.
    rerender(
      <GameScreen
        {...makeProps({ lastOutcome: 'correct', lastOutcomeSeq: 2 })}
      />,
    );
    expect(root).toHaveAttribute('data-flash', 'correct');
    expect(root).toHaveAttribute('data-flash-seq', '2');

    rerender(
      <GameScreen {...makeProps({ lastOutcome: 'pass', lastOutcomeSeq: 3 })} />,
    );
    expect(root).toHaveAttribute('data-flash', 'pass');
    expect(root).toHaveAttribute('data-flash-seq', '3');
    expect(screen.getByRole('status')).toHaveTextContent('PASS!');
  });
});
