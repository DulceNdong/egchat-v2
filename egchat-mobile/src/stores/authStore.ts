// Stub de compatibilidad — este proyecto usa getToken() de src/api.ts
// Los archivos business/* que importan useAuthStore usan este stub
import { getToken } from '../api';
import { useState, useEffect } from 'react';

export function useAuthStore() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    getToken().then(t => setToken(t || null)).catch(() => {});
  }, []);
  return { token };
}
