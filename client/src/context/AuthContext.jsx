import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../services/supabase.js';
import api from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadServerIdentity(accessToken) {
    try {
      const { data } = await api.post('/auth/session/verify', {}, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session?.access_token) {
        loadServerIdentity(data.session.access_token);
      }
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.access_token) {
        loadServerIdentity(nextSession.access_token);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => subscription.subscription.unsubscribe();
  }, []);

  async function login(email, password) {
    if (!supabase) throw new Error('Authentication is not configured');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await loadServerIdentity(data.session.access_token);
    return data;
  }

  async function register(fullName, email, password) {
    if (!supabase) throw new Error('Authentication is not configured');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/login`
      }
    });
    if (error) throw error;
    return data;
  }

  async function resetPassword(email) {
    if (!supabase) throw new Error('Authentication is not configured');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });
    if (error) throw error;
  }

  async function logout() {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ session, user, loading, login, register, resetPassword, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
