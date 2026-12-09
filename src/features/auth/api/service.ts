// Auth & akun saya — dki-be /api/auth/*, /api/user/me*.
import { API_URL, ApiError, api } from '@/lib/api';
import { clearSession, getRefreshToken } from '../utils/session';
import type { LoginPayload, Me, RiwayatMasuk, TokenResponse } from './types';

export async function login({ identifier, password }: LoginPayload): Promise<TokenResponse> {
  const isEmail = identifier.includes('@');
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      isEmail ? { email: identifier, password } : { username: identifier, password }
    )
  }).catch(() => {
    throw new ApiError(0, 'Koneksi ke server terputus. Coba lagi.');
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.data) {
    throw new ApiError(
      res.status,
      res.status === 401
        ? 'Nama pengguna atau kata sandi salah.'
        : typeof body?.error === 'string'
          ? body.error
          : 'Gagal masuk.'
    );
  }
  return body.data as TokenResponse;
}

export async function logout(): Promise<void> {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } finally {
    clearSession();
  }
}

export const getMe = () => api<Me>('/api/user/me');

export const changePassword = (password_lama: string, password_baru: string) =>
  api('/api/user/me/password', { method: 'PUT', body: { password_lama, password_baru } });

export const getRiwayatMasuk = () => api<RiwayatMasuk[]>('/api/user/me/riwayat-masuk');

export const keluarSesiLain = () =>
  api('/api/user/me/keluar-sesi-lain', {
    method: 'POST',
    body: { refresh_token: getRefreshToken() }
  });
