import type { User } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { fetchPlayerProfile, isSupabaseConfigured, supabase } from '../lib/supabase'
import type { PlayerProfile } from '../lib/supabase'
import { AuthContext } from './useAuth'
import type { AuthContextValue } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<PlayerProfile | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured)

  useEffect(() => {
    const client = supabase
    if (!client) {
      return
    }

    let mounted = true

    const loadSession = async () => {
      try {
        const {
          data: { session },
        } = await client.auth.getSession()
        if (!mounted) return
        const currentUser = session?.user ?? null
        setUser(currentUser)
        if (currentUser) {
          const prof = await fetchPlayerProfile(currentUser)
          if (mounted) setProfile(prof)
        } else {
          setProfile(null)
        }
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    void loadSession()

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (nextUser) {
        void fetchPlayerProfile(nextUser).then((prof) => {
          if (mounted) setProfile(prof)
        })
      } else {
        setProfile(null)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    })
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }, [])

  const refreshProfile = useCallback(async (): Promise<PlayerProfile | null> => {
    if (!user) return null
    const prof = await fetchPlayerProfile(user)
    setProfile(prof)
    return prof
  }, [user])

  const setProfileImmediate = useCallback((nextProfile: PlayerProfile) => {
    setProfile(nextProfile)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      isLoading,
      isConfigured: isSupabaseConfigured,
      signInWithGoogle,
      signOut,
      refreshProfile,
      setProfileImmediate,
    }),
    [isLoading, profile, refreshProfile, setProfileImmediate, signInWithGoogle, signOut, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
