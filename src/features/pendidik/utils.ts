import type { Pendidik } from './api/types';

/** Kolom data induk yang diperiksa kelengkapannya (G01 "Perlu dilengkapi", G02 "x dari y terisi"). */
const KOLOM: {
  key: keyof Pendidik;
  label: string;
  when?: (p: Pendidik) => boolean;
}[] = [
  {
    key: 'nip',
    label: 'NIP',
    when: (p) => p.status_kepegawaian === 'PNS' || p.status_kepegawaian === 'PPPK'
  },
  { key: 'nik', label: 'NIK' },
  { key: 'nuptk', label: 'NUPTK' },
  {
    key: 'golongan',
    label: 'Golongan',
    when: (p) => p.status_kepegawaian === 'PNS' || p.status_kepegawaian === 'PPPK'
  },
  {
    key: 'pangkat',
    label: 'Pangkat',
    when: (p) => p.status_kepegawaian === 'PNS'
  },
  { key: 'jabatan', label: 'Jabatan' },
  { key: 'jabatan_dapodik', label: 'Jabatan di Dapodik' },
  { key: 'program_studi', label: 'Program studi' },
  { key: 'tanggal_lahir', label: 'Tanggal lahir' },
  {
    key: 'tmt_cpns',
    label: 'TMT CPNS',
    when: (p) => p.status_kepegawaian === 'PNS'
  },
  { key: 'email', label: 'Email' },
  { key: 'telepon', label: 'Telepon' },
  { key: 'alamat_domisili', label: 'Alamat domisili' },
  { key: 'kota_domisili', label: 'Kota domisili' }
];

export function kelengkapan(p: Pendidik) {
  const cek = KOLOM.filter((k) => !k.when || k.when(p));
  const kosong = cek.filter((k) => {
    const v = p[k.key];
    return v === null || v === undefined || String(v).trim() === '';
  });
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
