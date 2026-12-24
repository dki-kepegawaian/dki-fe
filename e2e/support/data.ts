import { randomInt, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const NPSN = {
  smpn45: '20101045',
  rawaBuaya: '20101436',
  kembangan: '20101512',
  sman16: '20101016',
  smkn13: '20101013',
  smpn1Js: '20102001'
} as const;

const digit = (n: number) => Array.from({ length: n }, () => randomInt(10)).join('');

export const nipUnik = (awalan = '1985') => awalan + digit(18 - awalan.length);
export const digitUnik = digit;
export const unik = (teks: string) => `${teks} ${randomUUID().slice(0, 8)}`;

/** Tanggal YYYY-MM-DD menurut WIB, digeser `hari`. */
export function tanggal(hari = 0): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(
    new Date(Date.now() + hari * 86_400_000)
  );
}

/** Libur nasional dan cuti bersama, dibaca dari sumber yang sama dengan backend uji. */
const LIBUR = new Set(
  readFileSync(
    resolve(process.env.E2E_BE_DIR ?? '../dki-be', 'pkg/helpers/hari_libur.go'),
    'utf8'
  ).match(/\d{4}-\d{2}-\d{2}/g)
);

/** Hari kerja (di luar akhir pekan dan hari libur) ke-n sesudah `dari`; n=0 berarti `dari` atau hari kerja terdekat sesudahnya. */
export function hariKerja(n: number, dari = tanggal()): string {
  const d = new Date(`${dari}T00:00:00Z`);
  const libur = () =>
    d.getUTCDay() === 0 || d.getUTCDay() === 6 || LIBUR.has(d.toISOString().slice(0, 10));
  while (n === 0 && libur()) d.setUTCDate(d.getUTCDate() + 1);
  for (let i = 0; i < n; i++) {
    do d.setUTCDate(d.getUTCDate() + 1);
    while (libur());
  }
  return d.toISOString().slice(0, 10);
}

export interface Berkas {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\n' +
    'trailer<</Root 1 0 R>>\n%%EOF\n'
);

/** PDF sah; `ukuran` mengisi sampai tepat sekian byte. */
export function pdf(name = 'berkas.pdf', ukuran?: number): Berkas {
  const buffer = ukuran ? Buffer.concat([PDF, Buffer.alloc(ukuran - PDF.length, '0')]) : PDF;
  return { name, mimeType: 'application/pdf', buffer };
}

export const png = (name = 'gambar.png'): Berkas => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(64)])
});

/** Isi teks biasa dengan nama dan MIME PDF. */
export const pdfPalsu = (name = 'palsu.pdf'): Berkas => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from('ini bukan pdf')
});

export const MB = 1024 * 1024;
