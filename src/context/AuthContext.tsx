'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { watchAuthSession } from '@/lib/auth/session';
import { normalizeSkillLevel, type SkillLevel } from '@/lib/profile/levels';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  name: string;
  gender: 'boys' | 'girls';
  avatar_id: string;
  bio: string;
  level: SkillLevel;
  rating: number;
  peak_rating: number;
  matches_played: number;
  is_admin: boolean;
  phone?: string | null;
  show_phone?: boolean;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  profileError: string;
  hasTournamentAccess: boolean;
  managedTournamentIds: string[];
  canManageTournament: (tournamentId: string, createdBy?: string | null) => boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  isLoading: true,
  profileError: '',
  hasTournamentAccess: false,
  managedTournamentIds: [],
  canManageTournament: () => false,
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [managedTournamentIds, setManagedTournamentIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const supabase = createClient();
  const profileRequest = useRef(0);
  const accountId = useRef<string | null>(null);
  const invalidateProfile = useCallback(() => { profileRequest.current++; }, []);

  const loadProfile = useCallback(async (authUser: User) => {
    const request = ++profileRequest.current;
    setProfileError('');
    try {
      // 1. Fetch profile
      const { data: prof, error: profErr } = await supabase
        .from('profiles_view')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (request !== profileRequest.current) return;
      if (profErr) throw profErr;

      if (prof) {
        setProfile({ ...prof, level: normalizeSkillLevel(prof.level) } as UserProfile);

        // 2. Fetch manager roles and created tournaments
        const [{ data: managers, error: managerError }, { data: createdTourneys, error: tournamentError }] = await Promise.all([
          supabase
            .from('tournament_managers')
            .select('tournament_id')
            .eq('player_id', authUser.id),
          supabase
            .from('tournaments')
            .select('id')
            .eq('created_by', authUser.id),
        ]);

        if (request !== profileRequest.current) return;
        if (managerError) throw managerError;
        if (tournamentError) throw tournamentError;
        const allIds = new Set<string>();
        managers?.forEach((m) => allIds.add(m.tournament_id));
        createdTourneys?.forEach((t) => allIds.add(t.id));
        setManagedTournamentIds(Array.from(allIds));
      } else {
        setProfile(null);
        setManagedTournamentIds([]);
      }
    } catch (err) {
      console.error('Error loading profile:', err);
      // A temporary profile request failure must not clear an existing account.
      if (request === profileRequest.current) setProfileError('Could not load your profile. Please try again.');
    }
  }, [supabase]);

  const refreshProfile = async () => {
    const { data: { user: currentUser }, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (currentUser) {
      setUser(currentUser);
      await loadProfile(currentUser);
    } else {
      setUser(null);
      setProfile(null);
      setManagedTournamentIds([]);
    }
  };

  useEffect(() => {
    const stop = watchAuthSession((listener) => {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(listener);
      return () => subscription.unsubscribe();
    }, {
      setUser: (authUser) => {
        if (accountId.current !== (authUser?.id ?? null) || !authUser) {
          invalidateProfile();
          setProfile(null);
          setProfileError('');
          setManagedTournamentIds([]);
        }
        accountId.current = authUser?.id ?? null;
        setUser(authUser);
      },
      setLoading: setIsLoading,
      loadProfile,
    });

    return () => {
      stop();
      invalidateProfile();
    };
  }, [loadProfile, supabase, invalidateProfile]);

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Sign out error:', err);
    } finally {
      profileRequest.current++;
      setUser(null);
      setProfile(null);
      setManagedTournamentIds([]);
      router.push('/');
      router.refresh();
    }
  };

  const hasTournamentAccess = !!profile?.is_admin || managedTournamentIds.length > 0;

  const canManageTournament = useCallback(
    (tournamentId: string, createdBy?: string | null) => {
      if (profile?.is_admin) return true;
      if (managedTournamentIds.includes(tournamentId)) return true;
      if (createdBy && user?.id && createdBy === user.id) return true;
      return false;
    },
    [profile?.is_admin, managedTournamentIds, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isLoading,
        profileError,
        hasTournamentAccess,
        managedTournamentIds,
        canManageTournament,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
