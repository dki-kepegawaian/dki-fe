import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const APP_URL = process.env.E2E_APP_URL ?? 'http://localhost:3210';
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:18888';

// Test membuat data yang tidak bisa dihapus, jadi hanya boleh berjalan di stack lokal sekali pakai.
for (const url of [APP_URL, API_URL]) {
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error(`E2E hanya boleh berjalan di localhost, bukan ${url}`);
}

const BE = process.env.E2E_BE_DIR ?? resolve(process.cwd(), '../dki-be');

/** Kata sandi akun demo dibaca dari seed backend, supaya tidak ditulis ulang di repo ini. */
export function sandiDemo(): string {
  if (process.env.E2E_PASSWORD) return process.env.E2E_PASSWORD;
  const seed = JSON.parse(readFileSync(resolve(BE, 'database/seeders/json/fondasi.json'), 'utf8'));
  return seed.users[0].password;
}

export function sandiAdmin(): string {
  if (process.env.E2E_ADMIN_PASSWORD) return process.env.E2E_ADMIN_PASSWORD;
  const m = readFileSync(resolve(BE, 'docker-compose.yml'), 'utf8').match(
    /ADMIN_PASSWORD:-([^}]+)\}/
  );
  if (!m) throw new Error('Isi E2E_ADMIN_PASSWORD');
  return m[1];
}
