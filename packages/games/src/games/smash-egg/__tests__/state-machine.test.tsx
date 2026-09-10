import { act, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeWrapper, stubMatchMedia } from '../../../test-utils';
import { SmashEgg } from '../SmashEgg';
import type { SmashEggRef } from '../types';
import { demoEggs } from './test-utils';

const Wrapper = makeWrapper('en');

describe('SmashEgg — state machine', () => {
  beforeEach(() => {
    stubMatchMedia(false);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('預設 state 為 idle', () => {
    const ref = createRef<SmashEggRef>();
    render(<SmashEgg ref={ref} eggs={demoEggs} />, { wrapper: Wrapper });
    expect(ref.current?.getState()).toBe('idle');
  });

  it('pick(win) → won', () => {
    const ref = createRef<SmashEggRef>();
    render(<SmashEgg ref={ref} eggs={demoEggs} />, { wrapper: Wrapper });
    act(() => ref.current?.pick(0));
    act(() => vi.advanceTimersByTime(2000));
    expect(ref.current?.getState()).toBe('won');
  });

  it('pick(lose) → lost', () => {
    const ref = createRef<SmashEggRef>();
    render(<SmashEgg ref={ref} eggs={demoEggs} />, { wrapper: Wrapper });
    act(() => ref.current?.pick(1));
    act(() => vi.advanceTimersByTime(2000));
    expect(ref.current?.getState()).toBe('lost');
  });

  it('won → claim → claimed', () => {
    const ref = createRef<SmashEggRef>();
    render(<SmashEgg ref={ref} eggs={demoEggs} />, { wrapper: Wrapper });
    act(() => ref.current?.pick(0));
    act(() => vi.advanceTimersByTime(2000));
    act(() => ref.current?.claim());
    expect(ref.current?.getState()).toBe('claimed');
  });

  it('reset 回 idle + picked=null', () => {
    const ref = createRef<SmashEggRef>();
    render(<SmashEgg ref={ref} eggs={demoEggs} />, { wrapper: Wrapper });
    act(() => ref.current?.pick(0));
    act(() => vi.advanceTimersByTime(2000));
    act(() => ref.current?.reset());
    expect(ref.current?.getState()).toBe('idle');
    expect(ref.current?.getPicked()).toBeNull();
  });

  it('reducedMotion → 立即結算', () => {
    stubMatchMedia(true);
    vi.useRealTimers();
    const ref = createRef<SmashEggRef>();
    render(<SmashEgg ref={ref} eggs={demoEggs} />, { wrapper: Wrapper });
    act(() => ref.current?.pick(0));
    expect(ref.current?.getState()).toBe('won');
  });

  it('選中蛋保持高亮並讓向量錘動畫時長跟隨 hammerDelayMs', () => {
    const ref = createRef<SmashEggRef>();
    const { container } = render(<SmashEgg ref={ref} eggs={demoEggs} hammerDelayMs={900} />, {
      wrapper: Wrapper,
    });

    act(() => ref.current?.pick(0));
    const picked = container.querySelector<HTMLButtonElement>('.pk-egg__stage--picked');
    const hammer = picked?.querySelector<HTMLElement>('.pk-egg__hammer--swing');
    expect(picked).toBeDisabled();
    expect(hammer?.style.animationDuration).toBe('900ms');
    expect(hammer?.querySelector('svg')).toBeInTheDocument();
    expect(hammer?.parentElement).toBe(picked?.querySelector('.pk-egg__egg'));
  });
});
