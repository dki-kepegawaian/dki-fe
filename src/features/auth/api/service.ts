// ============================================================
// Auth Service — Data Access Layer
// ============================================================
// Talks to the backend (dki-be) directly from the browser.
// Uses NEXT_PUBLIC_API_URL (default: https://api-dki.aksara.blog).
// ============================================================

import { API_BASE_URL } from '@/lib/api-client';
import type { LoginPayload, TokenResponse } from './types';

interface ApiResponse<T> {
  status: boolean;
  message: string;
  data?: T;
  error?: unknown;
}

export async function login(payload: LoginPayload): Promise<TokenResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const body = (await res.json().catch(() => null)) as ApiResponse<TokenResponse> | null;
  if (!res.ok || !body?.status || !body.data) {
    throw new Error(typeof body?.error === 'string' ? body.error : 'Login failed');
  }

  return body.data;
}
