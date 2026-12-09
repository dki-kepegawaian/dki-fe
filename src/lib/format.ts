// Format tanggal & angka gaya Figma Teralur (bahasa Indonesia).
//   tgl('2026-10-27')        → "27 Okt 2026"
//   tglPanjang('2026-10-27') → "27 Oktober 2026"
//   hariTgl(...)             → "Selasa, 27 Oktober 2026"
//   jam(...)                 → "07.41"
//   rentang(a, b)            → "3–7 Nov 2026" / "28 Okt–6 Nov 2026"

type D = Date | string | number | null | undefined;

const toDate = (d: D): Date | null => {
  if (d === null || d === undefined || d === '') return null;
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? null : x;
};

const fmt = (d: D, o: Intl.DateTimeFormatOptions) => {
  const x = toDate(d);
  return x ? new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...o }).format(x) : '';
};

export const tgl = (d: D) =>
  fmt(d, { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
export const tglPanjang = (d: D) => fmt(d, { day: 'numeric', month: 'long', year: 'numeric' });
export const hariTgl = (d: D) =>
  fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const bulanTahun = (d: D) => fmt(d, { month: 'long', year: 'numeric' });
export const jam = (d: D) =>
  fmt(d, { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':', '.');
export const tglJam = (d: D) => (toDate(d) ? `${tgl(d)}, ${jam(d)}` : '');

export function rentang(a: D, b: D): string {
  const x = toDate(a);
  const y = toDate(b);
  if (!x || !y) return tgl(a || b);
  const sameYear = x.getFullYear() === y.getFullYear();
  const sameMonth = sameYear && x.getMonth() === y.getMonth();
  if (sameMonth && x.getDate() === y.getDate()) return tgl(x);
  if (sameMonth) return `${x.getDate()}–${tgl(y)}`;
  if (sameYear) return `${fmt(x, { day: 'numeric', month: 'short' }).replace('.', '')}–${tgl(y)}`;
  return `${tgl(x)}–${tgl(y)}`;
}

/** "Hari ini" / "Kemarin" / "Senin, 26 Okt" untuk pengelompokan notifikasi. */
export function relatifHari(d: D): string {
  const x = toDate(d);
  if (!x) return '';
  const today = new Date();
  const startOf = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  const diff = Math.round((startOf(today) - startOf(x)) / 86_400_000);
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Kemarin';
  return fmt(x, { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
}

/** NIP 18 digit → "19870614 201001 2 015". */
export function nip(v?: string | null): string {
  if (!v) return '';
  const s = v.replace(/\s/g, '');
  if (s.length !== 18) return v;
  return `${s.slice(0, 8)} ${s.slice(8, 14)} ${s.slice(14, 15)} ${s.slice(15)}`;
}

export const angka = (n?: number | null) =>
  n === null || n === undefined ? '—' : new Intl.NumberFormat('id-ID').format(n);

/** Sapaan menurut jam (WIB). */
export function sapaan(): string {
  const h = Number(fmt(new Date(), { hour: 'numeric', hour12: false }));
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Kompatibel dengan kode starter lama. */
export const formatDate = (d: D, o?: Intl.DateTimeFormatOptions) =>
  o ? fmt(d, { day: 'numeric', month: 'long', year: 'numeric', ...o }) : tglPanjang(d);
