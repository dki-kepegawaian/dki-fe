'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import { TrButton } from '@/components/teralur/ui';
import { ApiError, apiDownload, apiOpen } from '@/lib/api';
import type { Nilai, ParameterKey, Periode } from '../api/types';

export const PARAMETER: { key: ParameterKey; label: string; description: string }[] = [
  {
    key: 'berorientasi_pelayanan',
    label: 'Berorientasi Pelayanan',
    description: 'Memahami dan memenuhi kebutuhan warga sekolah dengan ramah.'
  },
  {
    key: 'akuntabel',
    label: 'Akuntabel',
    description: 'Melaksanakan tugas dengan jujur, cermat, dan bertanggung jawab.'
  },
  {
    key: 'kompeten',
    label: 'Kompeten',
    description: 'Terus belajar dan mengembangkan kapabilitas kerja.'
  },
  { key: 'harmonis', label: 'Harmonis', description: 'Saling peduli dan menghargai perbedaan.' },
  {
    key: 'loyal',
    label: 'Loyal',
    description: 'Berdedikasi dan mengutamakan kepentingan bangsa.'
  },
  {
    key: 'adaptif',
    label: 'Adaptif',
    description: 'Terus berinovasi dan antusias menghadapi perubahan.'
  },
  { key: 'kolaboratif', label: 'Kolaboratif', description: 'Membangun kerja sama yang sinergis.' }
];

export const NILAI_KOSONG: Nilai = {
  berorientasi_pelayanan: null,
  akuntabel: null,
  kompeten: null,
  harmonis: null,
  loyal: null,
  adaptif: null,
  kolaboratif: null
};

/** Predikat & rentang mengikuti dki-be (catatan kinerja_p3k.md). */
const PREDIKAT: { min: number; label: string; rentang: string }[] = [
  { min: 4.5, label: 'Sangat baik', rentang: '4,5–5,0' },
  { min: 3.5, label: 'Baik', rentang: '3,5–4,4' },
  { min: 2.5, label: 'Cukup', rentang: '2,5–3,4' },
  { min: 1.5, label: 'Kurang', rentang: '1,5–2,4' },
  { min: 0, label: 'Sangat kurang', rentang: '1,0–1,4' }
];

/** Rata-rata parameter terisi, dibulatkan 1 desimal (sama dengan backend). */
export function hitungNilai(n: Partial<Nilai>) {
  const isi = PARAMETER.map((p) => n[p.key]).filter((v): v is number => typeof v === 'number');
  if (isi.length === 0) return { terisi: 0, nilai: null, predikat: null };
  const nilai = Math.round((isi.reduce((a, b) => a + b, 0) / isi.length) * 10) / 10;
  const predikat = PREDIKAT.find((p) => nilai >= p.min)!;
  return { terisi: isi.length, nilai, predikat };
}

export const kategori = (predikat?: string | null) => {
  const p = PREDIKAT.find((x) => x.label.toLowerCase() === predikat?.toLowerCase());
  return p ? `${p.label} (${p.rentang})` : '—';
};

/** 4.2 → "4,2". */
export const desimal = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : n.toFixed(1).replace('.', ',');

export const nilaiPredikat = (n: number | null | undefined, predikat?: string) =>
  n === null || n === undefined ? '—' : `${desimal(n)} · ${predikat ?? ''}`;

/* ---------------------------------------------------------------- Periode */

export function periodeSekarang(): Periode {
  const d = new Date();
  return { tahun: d.getFullYear(), semester: d.getMonth() >= 6 ? 2 : 1 };
}

const BULAN = { 1: 'Januari–Juni', 2: 'Juli–Desember' } as const;

/** "Semester 2 · Juli–Desember 2026" */
export const periodeLabel = (p: Periode) =>
  `Semester ${p.semester} · ${BULAN[p.semester]} ${p.tahun}`;
/** "Semester 2, Juli–Desember 2026" */
export const periodeKoma = (p: Periode) =>
  `Semester ${p.semester}, ${BULAN[p.semester]} ${p.tahun}`;

/** Periode sekarang + 3 semester sebelumnya. */
export function daftarPeriode(n = 4): Periode[] {
  const out: Periode[] = [];
  let { tahun, semester } = periodeSekarang();
  for (let i = 0; i < n; i++) {
    out.push({ tahun, semester });
    if (semester === 2) semester = 1;
    else {
      semester = 2;
      tahun -= 1;
    }
  }
  return out;
}

export const periodeKey = (p: Periode) => `${p.tahun}-${p.semester}`;

export function parsePeriode(v: string | null | undefined): Periode | null {
  const m = /^(\d{4})-([12])$/.exec(v ?? '');
  return m ? { tahun: Number(m[1]), semester: Number(m[2]) as 1 | 2 } : null;
}

/* ---------------------------------------------------------------- UI kecil */

/** Badge status penilaian; pegawai tanpa penilaian = "Belum dinilai". */
export function PenilaianBadge({ status }: { status?: string | null }) {
  if (!status) return <Badge tone='draf'>Belum dinilai</Badge>;
  return <StatusBadge modul='kinerja_p3k' status={status} />;
}

export const statusPegawai = (nip: string | null | undefined, status: string) =>
  `${status === 'PPPK_PW' ? 'PPPK Paruh Waktu' : status} · ${nip ? nip : 'tanpa NIP'}`;

function useBerkas() {
  const [busy, setBusy] = React.useState(false);
  const run = async (fn: () => Promise<void>, gagal: string) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(gagal, { description: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

export function UnduhButton({
  url,
  filename,
  children,
  variant = 'primary',
  size = 'md'
}: {
  url: string;
  filename: string;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const { busy, run } = useBerkas();
  return (
    <TrButton
      variant={variant}
      size={size}
      loading={busy}
      loadingText='Mengunduh…'
      icon={<Lu.Download className='size-4' />}
      onClick={() => run(() => apiDownload(url, filename), 'Dokumen gagal diunduh')}
    >
      {children}
    </TrButton>
  );
}

export function LihatButton({
  url,
  children = 'Lihat',
  variant = 'ghost'
}: {
  url: string;
  children?: React.ReactNode;
  variant?: 'ghost' | 'secondary';
}) {
  const { busy, run } = useBerkas();
  return (
    <TrButton
      variant={variant}
      size={variant === 'ghost' ? 'sm' : 'md'}
      loading={busy}
      icon={<Lu.Eye className='size-4' />}
      onClick={() => run(() => apiOpen(url), 'Dokumen gagal dibuka')}
    >
      {children}
    </TrButton>
  );
}

/** Kartu angka nilai akhir: "4,3  Baik". */
export function NilaiBesar({
  nilai,
  predikat
}: {
  nilai: number | null;
  predikat?: string | null;
}) {
  return (
    <p className='flex items-baseline gap-2.5'>
      <span className='text-ink text-[40px] leading-[1.1] font-semibold'>{desimal(nilai)}</span>
      {predikat && <span className='text-st-selesai-fg text-sm font-semibold'>{predikat}</span>}
    </p>
  );
}
