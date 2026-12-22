import { type APIRequestContext, type APIResponse, expect } from '@playwright/test';
import { type Berkas, nipUnik, unik } from './data';
import { API_URL, sandiAdmin, sandiDemo } from './env';

export const AKUN = {
  staf: 'staf.jb@teralur.test',
  stafJs: 'staf.js@teralur.test',
  pimpinan: 'pimpinan.jb@teralur.test',
  operator: 'operator.smpn45@teralur.test',
  operatorSd: 'operator.sdnrawabuaya09@teralur.test',
  admin: 'admin@teralur.test'
} as const;
export type Peran = keyof typeof AKUN;

export interface Sesi {
  access_token: string;
  refresh_token: string;
  role: string;
}

/** Peran seed, atau sesi akun yang dibuat test sendiri. */
export type Pelaku = Peran | Sesi;

type Nilai = string | number | boolean | Berkas;
export interface Opsi {
  json?: unknown;
  /** Multipart; array berarti field yang sama dikirim berulang. */
  form?: Record<string, Nilai | Nilai[]>;
  query?: Record<string, string | number | boolean>;
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- bentuk respons beragam per modul */
type Data = any;

// Per worker. Token akses berlaku 15 menit; diperbarui sesudah 10 menit.
const cache = new Map<string, { sesi: Sesi; pada: number }>();

export class Api {
  constructor(private readonly ctx: APIRequestContext) {}

  async login(identifier: string, password: string): Promise<Sesi> {
    const res = await this.ctx.post(`${API_URL}/api/auth/login`, {
      data: { [identifier.includes('@') ? 'email' : 'username']: identifier, password }
    });
    expect(res.status(), `login ${identifier}: ${await res.text()}`).toBe(200);
    return (await res.json()).data;
  }

  /** Sesi baru untuk satu browser: refresh token sekali pakai, jadi tidak boleh dibagi. */
  sesiBaru(peran: Peran): Promise<Sesi> {
    return this.login(AKUN[peran], peran === 'admin' ? sandiAdmin() : sandiDemo());
  }

  private async token(p: Pelaku): Promise<string> {
    if (typeof p !== 'string') return p.access_token;
    const ada = cache.get(p);
    if (ada && Date.now() - ada.pada < 600_000) return ada.sesi.access_token;
    const sesi = await this.sesiBaru(p);
    cache.set(p, { sesi, pada: Date.now() });
    return sesi.access_token;
  }

  /** Respons mentah, untuk memeriksa status galat. */
  async kirim(p: Pelaku | null, method: string, path: string, o: Opsi = {}): Promise<APIResponse> {
    let multipart: FormData | undefined;
    if (o.form) {
      multipart = new FormData();
      for (const [k, v] of Object.entries(o.form))
        for (const x of Array.isArray(v) ? v : [v])
          if (typeof x === 'object')
            multipart.append(k, new File([new Uint8Array(x.buffer)], x.name, { type: x.mimeType }));
          else multipart.append(k, String(x));
    }
    return this.ctx.fetch(`${API_URL}${path}`, {
      method,
      headers: p ? { Authorization: `Bearer ${await this.token(p)}` } : {},
      data: o.json,
      multipart,
      params: o.query
    });
  }

  /** Wajib berhasil; mengembalikan `data`. Dipakai untuk menyiapkan precondition. */
  async ok(p: Pelaku, method: string, path: string, o: Opsi = {}): Promise<Data> {
    const res = await this.kirim(p, method, path, o);
    expect(res.ok(), `${method} ${path} → ${res.status()} ${await res.text()}`).toBe(true);
    return (await res.json()).data;
  }

  /** Wajib gagal dengan `status`; mengembalikan teks galat. */
  async gagal(
    p: Pelaku | null,
    status: number,
    method: string,
    path: string,
    o: Opsi = {}
  ): Promise<string> {
    const res = await this.kirim(p, method, path, o);
    const isi = await res.text();
    expect(res.status(), `${method} ${path} → ${isi}`).toBe(status);
    const b = JSON.parse(isi || '{}');
    return typeof b.error === 'string' ? b.error : (b.message ?? isi);
  }

  async sekolahId(npsn: string): Promise<string> {
    const d = await this.ok('admin', 'GET', '/api/sekolah', { query: { search: npsn } });
    return d.find((s: Data) => s.npsn === npsn).id;
  }

  /** Guru baru dengan NIP unik. Pengajuan tidak bisa dihapus, jadi jangan memakai guru seed. */
  async guru(npsn: string, ubah: Record<string, unknown> = {}): Promise<Data> {
    return this.ok('admin', 'POST', '/api/pendidik', {
      json: {
        sekolah_id: await this.sekolahId(npsn),
        nama: unik('Guru Uji'),
        nip: nipUnik(),
        status_kepegawaian: 'PNS',
        pangkat: 'Penata Muda',
        golongan: 'III/a',
        jabatan: 'Guru Mapel',
        ...ubah
      }
    });
  }

  /** Akun baru; untuk test yang mengganti sandi, keluar, atau menonaktifkan akun. */
  async akun(role: string, ubah: Record<string, unknown> = {}): Promise<Data> {
    const kode = nipUnik('9').slice(0, 10);
    const json = {
      name: `Akun Uji ${kode}`,
      username: `uji.${kode}`,
      email: `uji.${kode}@teralur.test`,
      role,
      password: `Sandi${kode}`,
      ...ubah
    };
    const data = await this.ok('admin', 'POST', '/api/akun', { json });
    return { ...data, email: json.email, username: json.username, password: json.password };
  }
}
