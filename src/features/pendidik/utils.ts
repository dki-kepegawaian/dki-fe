import type { Pendidik, StatusKepegawaian } from './api/types';

/** Kolom yang hanya berlaku untuk status kepegawaian tertentu; kolom lain berlaku untuk semua. */
const BERLAKU: Partial<Record<keyof Pendidik, StatusKepegawaian[]>> = {
  nip: ['PNS', 'PPPK', 'PPPK_PW'],
  nrk: ['PPPK', 'PPPK_PW'],
  nikki: ['KKI'],
  golongan: ['PNS', 'PPPK'],
  pangkat: ['PNS'],
  tmt_cpns: ['PNS'],
  tmt_golongan: ['PNS']
};

export const berlaku = (status: StatusKepegawaian, k: keyof Pendidik) =>
  BERLAKU[k]?.includes(status) ?? true;

/** Kolom data induk yang diperiksa kelengkapannya (G01 "Perlu dilengkapi", G02 "x dari y terisi"). */
const KOLOM: {
  key: keyof Pendidik;
  label: string;
  when?: (p: Pendidik) => boolean;
}[] = [
  {
    key: 'nip',
    label: 'NIP',
    // PPPK Paruh Waktu bisa belum ber-NIP.
    when: (p) => p.status_kepegawaian === 'PNS' || p.status_kepegawaian === 'PPPK'
  },
  { key: 'nik', label: 'NIK' },
  { key: 'nuptk', label: 'NUPTK' },
  { key: 'nikki', label: 'NIKKI' },
  { key: 'golongan', label: 'Golongan' },
  { key: 'pangkat', label: 'Pangkat' },
  { key: 'jabatan', label: 'Jabatan' },
  { key: 'jabatan_dapodik', label: 'Jabatan di Dapodik' },
  { key: 'program_studi', label: 'Program studi' },
  { key: 'tanggal_lahir', label: 'Tanggal lahir' },
  { key: 'tmt_cpns', label: 'TMT CPNS' },
  { key: 'tmt_golongan', label: 'TMT golongan' },
  { key: 'email', label: 'Email' },
  { key: 'telepon', label: 'Telepon' },
  { key: 'alamat_domisili', label: 'Alamat domisili' },
  { key: 'kota_domisili', label: 'Kota domisili' }
];

const terisi = (p: Pendidik, k: keyof Pendidik) => String(p[k] ?? '').trim() !== '';
const wajib = (p: Pendidik) =>
  KOLOM.filter((k) => berlaku(p.status_kepegawaian, k.key) && (!k.when || k.when(p)));

/** Tampil di profil bila berisi, atau memang harus diisi untuk status kepegawaiannya. */
export const tampil = (p: Pendidik, k: keyof Pendidik) =>
  terisi(p, k) || wajib(p).some((w) => w.key === k);

export function kelengkapan(p: Pendidik) {
  const cek = wajib(p);
  const kosong = cek.filter((k) => !terisi(p, k.key));
  return {
    total: cek.length,
    terisi: cek.length - kosong.length,
    kosong: kosong.map((k) => k.label)
  };
}

/** Baris identitas di bawah nama: NIP, NIKKI, atau "Tanpa NIP". */
export function identitas(
  p: Pick<Pendidik, 'nip' | 'nikki'>,
  nipFmt: (v?: string | null) => string
) {
  if (p.nip) return `NIP ${nipFmt(p.nip)}`;
  if (p.nikki) return `NIKKI ${p.nikki}`;
  return 'Tanpa NIP';
}

/** "3173051234560008" → "3173 05•• •••• 0008" (Figma G02). */
export function maskNik(v?: string) {
  if (!v || v.length !== 16) return v ?? '';
  return `${v.slice(0, 4)} ${v.slice(4, 6)}•• •••• ${v.slice(12)}`;
}
