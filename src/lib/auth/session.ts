import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';

type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;

interface SessionHandlers {
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  loadProfile: (user: User) => Promise<void>;
}

// INITIAL_SESSION is the SDK's persisted-session result. Keep protected pages
// loading until its profile and permissions are ready, too.
export function watchAuthSession(
  subscribe: (listener: AuthListener) => () => void,
  handlers: SessionHandlers,
) {
  let active = true;
  let revision = 0;
  let accountId: string | null = null;
  let ready = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const unsubscribe = subscribe((_event, session) => {
    if (!active) return;
    const user = session?.user ?? null;
    handlers.setUser(user);

    // Token refresh and tab focus don't require another profile request.
    if (user && user.id === accountId && ready && _event !== 'USER_UPDATED') return;

    const request = ++revision;
    clearTimeout(timer);
    accountId = user?.id ?? null;
    ready = false;

    if (!user) {
      handlers.setLoading(false);
      return;
    }

    handlers.setLoading(true);
    // Supabase holds its auth lock during callbacks. Start database queries
    // after it returns so session restoration and sign-in cannot deadlock.
    timer = setTimeout(async () => {
      try {
        await handlers.loadProfile(user);
      } finally {
        if (active && request === revision) {
          ready = true;
          handlers.setLoading(false);
        }
      }
    }, 0);
  });

  return () => {
    active = false;
    revision++;
    clearTimeout(timer);
    unsubscribe();
  };
}
