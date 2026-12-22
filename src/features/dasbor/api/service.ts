import { periodeSaatIni } from '@/features/anjab/periode';
import { api, apiDownload, apiPage } from '@/lib/api';
import type {
  AnjabPeriode,
  AnjabSekolah,
  DisiplinKasus,
  PengajuanItem,
  PengajuanQuery,
  Ringkasan,
  TugasItem,
  TugasKategori,
  TugasQuery
} from './types';

export async function getTugas(q: TugasQuery) {
  const res = await apiPage<TugasItem>('/api/dasbor/tugas', { ...q });
  return {
    ...res,
    per_kategori: (res.per_kategori ?? {}) as Record<TugasKategori, number>
  };
}

export const getPengajuan = (q: PengajuanQuery) =>
  apiPage<PengajuanItem>('/api/dasbor/pengajuan', { ...q });

export const unduhPengajuanCsv = (q: PengajuanQuery) =>
  apiDownload('/api/dasbor/pengajuan/ekspor', 'rekap-pengajuan.csv', {
    modul: q.modul,
    kelompok: q.kelompok,
    search: q.search
  });

export const getRingkasan = (bulan?: string) =>
  api<Ringkasan>('/api/dasbor/ringkasan', { query: { bulan } });

export const unduhRekapPdf = (bulan: string) =>
  apiDownload('/api/dasbor/ringkasan/pdf', `rekap-kepegawaian-${bulan}.pdf`, { bulan });

/** Periode Anjab saat ini; aturannya sama dengan halaman Analisis Jabatan. */
export async function getAnjabPeriodeTerbaru(): Promise<AnjabPeriode | null> {
  const res = await apiPage<AnjabPeriode>('/api/anjab/periode', { per_page: 50 });
  return periodeSaatIni(res.data) ?? null;
}

export const getAnjabSekolah = (q: { periode_id?: string; status?: string; per_page?: number }) =>
  apiPage<AnjabSekolah>('/api/anjab/sekolah', q);

export const getKasusMenungguKeputusan = (per_page = 5) =>
  apiPage<DisiplinKasus>('/api/disiplin', { status: 'menunggu_keputusan', per_page });

export const getKasus = (id: string) => api<DisiplinKasus>(`/api/disiplin/${id}`);
