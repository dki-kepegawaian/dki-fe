// Kamus nilai backend (dki-be/modules/disiplin/dto: LabelPelanggaran, KatalogHukuman).
import type { DisiplinStatus, Tingkat } from './api/types';

export const JENIS_PELANGGARAN: { value: string; label: string }[] = [
  { value: 'ketidakhadiran', label: 'Ketidakhadiran tanpa keterangan' },
  { value: 'jam_kerja', label: 'Tidak menaati ketentuan jam kerja' },
  { value: 'target_kinerja', label: 'Tidak mencapai target kinerja' },
  { value: 'penyalahgunaan_wewenang', label: 'Penyalahgunaan wewenang' },
  { value: 'gratifikasi', label: 'Menerima hadiah atau gratifikasi terkait jabatan' },
  { value: 'netralitas', label: 'Tidak netral dalam pemilu atau pemilihan kepala daerah' },
  { value: 'barang_milik_negara', label: 'Penyalahgunaan barang milik negara' },
  { value: 'lainnya', label: 'Pelanggaran kewajiban atau larangan lainnya' }
];

export const TINGKAT: { value: Tingkat; label: string }[] = [
  { value: 'ringan', label: 'Ringan' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'berat', label: 'Berat' }
];

export const tingkatLabel = (t?: string) => TINGKAT.find((x) => x.value === t)?.label ?? '';

export const KATALOG_HUKUMAN: { value: string; tingkat: Tingkat; label: string; bulan: number }[] =
  [
    { value: 'teguran_lisan', tingkat: 'ringan', label: 'Teguran lisan', bulan: 0 },
    { value: 'teguran_tertulis', tingkat: 'ringan', label: 'Teguran tertulis', bulan: 0 },
    {
      value: 'pernyataan_tidak_puas',
      tingkat: 'ringan',
      label: 'Pernyataan tidak puas secara tertulis',
      bulan: 0
    },
    {
      value: 'potong_tukin_6_bulan',
      tingkat: 'sedang',
      label: 'Pemotongan tunjangan kinerja 25% selama 6 bulan',
      bulan: 6
    },
    {
      value: 'potong_tukin_9_bulan',
      tingkat: 'sedang',
      label: 'Pemotongan tunjangan kinerja 25% selama 9 bulan',
      bulan: 9
    },
    {
      value: 'potong_tukin_12_bulan',
      tingkat: 'sedang',
      label: 'Pemotongan tunjangan kinerja 25% selama 12 bulan',
      bulan: 12
    },
    {
      value: 'penurunan_jabatan',
      tingkat: 'berat',
      label: 'Penurunan jabatan setingkat lebih rendah selama 12 bulan',
      bulan: 12
    },
    {
      value: 'pembebasan_jabatan',
      tingkat: 'berat',
      label: 'Pembebasan dari jabatan menjadi jabatan pelaksana selama 12 bulan',
      bulan: 12
    },
    {
      value: 'pemberhentian',
      tingkat: 'berat',
      label: 'Pemberhentian dengan hormat tidak atas permintaan sendiri',
      bulan: 0
    }
  ];

export const hukumanByTingkat = (t?: string) => KATALOG_HUKUMAN.filter((h) => h.tingkat === t);
export const hukumanBermasa = (jenis?: string) =>
  (KATALOG_HUKUMAN.find((h) => h.value === jenis)?.bulan ?? 0) > 0;

/** Label berkas di layar (jenis backend → judul baris berkas). */
export const LABEL_BERKAS: Record<string, string> = {
  bukti_awal: 'Bukti awal',
  bukti_pendukung: 'Bukti pendukung',
  kelengkapan: 'Dokumen kelengkapan',
  bap: 'Berita Acara Pemeriksaan (BAP) bertanda tangan',
  tanggapan_pegawai: 'Tanggapan tertulis pegawai',
  bukti_tambahan: 'Bukti tambahan dari pegawai',
  salinan_keputusan: 'Salinan keputusan',
  bukti_penyampaian: 'Bukti penyampaian keputusan kepada pegawai',
  laporan_pelaksanaan: 'Laporan pelaksanaan hukuman disiplin'
};

export type Peran = 'staf' | 'operator' | 'pimpinan';

export const peranDari = (role?: string): Peran =>
  role === 'operator_sekolah' ? 'operator' : role === 'pimpinan' ? 'pimpinan' : 'staf';

/** Kelompok chip filter per peran (status dipisah koma untuk ?status=). */
export const KELOMPOK: Record<Peran, Record<'perlu' | 'berjalan' | 'selesai', DisiplinStatus[]>> = {
  staf: {
    perlu: ['registrasi', 'pemeriksaan', 'sanksi_ditetapkan'],
    berjalan: ['perlu_kelengkapan', 'menunggu_keputusan', 'tindak_lanjut'],
    selesai: ['selesai', 'tidak_dilanjutkan']
  },
  operator: {
    perlu: ['perlu_kelengkapan', 'tindak_lanjut'],
    berjalan: ['registrasi', 'pemeriksaan', 'menunggu_keputusan', 'sanksi_ditetapkan'],
    selesai: ['selesai', 'tidak_dilanjutkan']
  },
  pimpinan: {
    perlu: ['menunggu_keputusan'],
    berjalan: [
      'registrasi',
      'perlu_kelengkapan',
      'pemeriksaan',
      'sanksi_ditetapkan',
      'tindak_lanjut'
    ],
    selesai: ['selesai', 'tidak_dilanjutkan']
  }
};
