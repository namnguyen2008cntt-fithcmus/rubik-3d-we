import type { User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { PlayerProfile } from '../lib/supabase'

export interface AuthContextValue {
  user: User | null
  profile: PlayerProfile | null
  isLoading: boolean
  isConfigured: boolean
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<PlayerProfile | null>
  setProfileImmediate: (profile: PlayerProfile) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider')
  }
  return ctx
}
