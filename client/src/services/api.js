import axios from 'axios';
import { supabaseUrl } from './supabase.js';

const isLocalDevelopmentHost = typeof window !== 'undefined'
  && ['localhost', '127.0.0.1'].includes(window.location.hostname);
const configuredApiBaseUrl = isLocalDevelopmentHost
  ? import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
  : '/api';
const apiBaseUrl = isLocalDevelopmentHost
  && window.location.hostname === '127.0.0.1'
  && configuredApiBaseUrl.includes('localhost')
  ? configuredApiBaseUrl.replace('localhost', '127.0.0.1')
  : configuredApiBaseUrl;

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const sessionValue = localStorage.getItem(`sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`);
  if (sessionValue) {
    try {
      const session = JSON.parse(sessionValue);
      if (session?.access_token) config.headers.Authorization = `Bearer ${session.access_token}`;
    } catch {
      // Leave the request unauthenticated if the session is malformed.
    }
  }
  return config;
});

export default api;
