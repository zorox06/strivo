import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { watchAuthSession } from '../src/lib/auth/session';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

function setup() {
  let listener!: (event: AuthChangeEvent, session: Session | null) => void;
  const unsubscribe = vi.fn();
  const handlers = {
    setUser: vi.fn(),
    setLoading: vi.fn(),
    loadProfile: vi.fn<(user: User) => Promise<void>>(async () => {}),
  };
  const stop = watchAuthSession((callback) => {
    listener = callback;
    return unsubscribe;
  }, handlers);
  const emit = (event: AuthChangeEvent, id: string | null = 'saved-player') => {
    listener(event, id ? { user: { id } } as Session : null);
  };
  return { ...handlers, stop, emit, unsubscribe };
}

describe('saved session restoration', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('waits for the saved profile and permissions before allowing route guards', async () => {
    const profile = deferred();
    const auth = setup();
    auth.loadProfile.mockReturnValue(profile.promise);
    auth.emit('INITIAL_SESSION');
    expect(auth.setUser).toHaveBeenCalledWith({ id: 'saved-player' });
    expect(auth.loadProfile).not.toHaveBeenCalled();
    expect(auth.setLoading).toHaveBeenLastCalledWith(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(auth.setLoading).not.toHaveBeenCalledWith(false);
    profile.resolve();
    await Promise.resolve();
    expect(auth.setLoading).toHaveBeenLastCalledWith(false);
    auth.stop();
  });

  it('keeps an initialized account ready during token refresh and tab focus', async () => {
    const auth = setup();
    auth.emit('INITIAL_SESSION');
    await vi.advanceTimersByTimeAsync(0);
    auth.setLoading.mockClear();
    auth.emit('TOKEN_REFRESHED');
    auth.emit('SIGNED_IN');
    await vi.advanceTimersByTimeAsync(0);
    expect(auth.loadProfile).toHaveBeenCalledTimes(1);
    expect(auth.setLoading).not.toHaveBeenCalled();
    auth.stop();
  });

  it('does not restore a signed-out account when an old request finishes', async () => {
    const profile = deferred();
    const auth = setup();
    auth.loadProfile.mockReturnValue(profile.promise);
    auth.emit('INITIAL_SESSION');
    await vi.advanceTimersByTimeAsync(0);
    auth.emit('SIGNED_OUT', null);
    auth.setLoading.mockClear();
    profile.resolve();
    await Promise.resolve();
    expect(auth.setUser).toHaveBeenLastCalledWith(null);
    expect(auth.setLoading).not.toHaveBeenCalled();
    auth.stop();
  });

  it('keeps a newly selected account loading while an earlier request finishes', async () => {
    const first = deferred();
    const second = deferred();
    const auth = setup();
    auth.loadProfile.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    auth.emit('INITIAL_SESSION', 'first-player');
    await vi.advanceTimersByTimeAsync(0);
    auth.emit('SIGNED_IN', 'second-player');
    await vi.advanceTimersByTimeAsync(0);
    first.resolve();
    await Promise.resolve();
    expect(auth.setLoading).not.toHaveBeenCalledWith(false);
    second.resolve();
    await Promise.resolve();
    expect(auth.setLoading).toHaveBeenLastCalledWith(false);
    expect(auth.setUser).toHaveBeenLastCalledWith({ id: 'second-player' });
    auth.stop();
  });

  it('completes guest initialization and cancels work on unmount', async () => {
    const auth = setup();
    auth.emit('INITIAL_SESSION', null);
    expect(auth.setLoading).toHaveBeenLastCalledWith(false);
    auth.emit('SIGNED_IN');
    auth.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(auth.loadProfile).not.toHaveBeenCalled();
    expect(auth.unsubscribe).toHaveBeenCalledOnce();
  });
});
