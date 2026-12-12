import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../services/supabase.js';
import api from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startupError, setStartupError] = useState('');

  const loadSession = useCallback(async (session) => {
    if (!session?.access_token) {
      setUser(null);
      return null;
    }

    try {
      const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const { data } = await api.get('/auth/session', {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      const mfaVerified = assurance?.currentLevel === 'aal2'
        || data.user?.mfaVerified === true;

      if (!mfaVerified) {
        setUser(null);
        return null;
      }

      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setStartupError('Supabase is not configured in the frontend environment.');
      setLoading(false);
      return undefined;
    }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) loadSession(data.session).finally(() => active && setLoading(false));
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) loadSession(session).finally(() => active && setLoading(false));
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [loadSession]);

  const login = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;

    const mfaStatus = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const factorsResult = await supabase.auth.mfa.listFactors();
    const totpFactors = factorsResult.data?.totp?.filter((factor) => factor.status === 'verified') || [];

    if (mfaStatus.data?.currentLevel === 'aal2') {
      await supabase.auth.refreshSession();
      await api.post('/auth/mfa/complete', { method: 'totp' });
      await loadSession(data.session);
      return { step: 'complete' };
    }

    return {
      step: 'mfa_required',
      factors: totpFactors
    };
  }, [loadSession]);

  const register = useCallback(async (fullName, email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${window.location.origin}/login`
      }
    });
    if (error) throw error;
    return data;
  }, []);

  const startMfaEnrollment = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Authenticator app'
    });
    if (error) throw error;
    return data;
  }, []);

  const verifyMfaEnrollment = useCallback(async (factorId, code) => {
    const { data, error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) throw error;
    await supabase.auth.refreshSession();
    await api.post('/auth/mfa/complete', { method: 'totp' });
    const session = await supabase.auth.getSession();
    await loadSession(session.data.session);
    return data;
  }, [loadSession]);

  const verifyMfa = useCallback(async (factorId, code) => {
    const { data, error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) throw error;
    await supabase.auth.refreshSession();
    await api.post('/auth/mfa/complete', { method: 'totp' });
    const session = await supabase.auth.getSession();
    await loadSession(session.data.session);
    return data;
  }, [loadSession]);

  const sendEmailOtp = useCallback(async (email) => {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false }
    });
    if (error) throw error;
  }, []);

  const verifyEmailOtp = useCallback(async (email, code) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code,
      type: 'email'
    });
    if (error) throw error;
    await api.post('/auth/mfa/complete', { method: 'email' });
    await loadSession(data.session);
    return data;
  }, [loadSession]);

  const resetPassword = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/recover`
    });
    if (error) throw error;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // Local UI logout should still complete if the server marker is unavailable.
    }
    if (supabase) await supabase.auth.signOut();
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    startupError,
    login,
    register,
    startMfaEnrollment,
    verifyMfaEnrollment,
    verifyMfa,
    sendEmailOtp,
    verifyEmailOtp,
    resetPassword,
    logout,
    refreshSession: async () => {
      const { data } = await supabase.auth.getSession();
      return loadSession(data.session);
    }
  }), [user, loading, startupError, login, register, startMfaEnrollment, verifyMfaEnrollment, verifyMfa, sendEmailOtp, verifyEmailOtp, resetPassword, logout, loadSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
