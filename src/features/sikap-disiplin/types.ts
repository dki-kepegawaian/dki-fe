export type KasusStatus =
  | 'Registrasi'
  | 'Perlu Kelengkapan'
  | 'Pemeriksaan'
  | 'Menunggu Keputusan'
  | 'Tindak Lanjut'
  | 'Selesai'
  | 'Tidak Dilanjutkan';

export type KasusKategori = 'perlu_tindakan' | 'berjalan' | 'selesai';

export type TingkatHukuman = 'Ringan' | 'Sedang' | 'Berat';

export type DisiplinStepStatus = 'completed' | 'active' | 'warning' | 'pending';

export interface DisiplinStep {
  id: number;
  title: string;
  subtitle?: string;
  status: DisiplinStepStatus;
}

export interface DokumenPreviewItem {
  title: string;
  fileName: string;
  meta: string;
  pages?: number;
}

export interface PegawaiDisiplin {
  nip: string;
  nama: string;
  pangkat: string;
  jabatan: string;
  status: string;
  unitKerja: string;
}

export interface KasusDisiplinItem {
  nomor: string;
  nama: string;
  sekolah: string;
  tahap: string;
  tenggat: string;
  status: KasusStatus;
  kategori: KasusKategori;
  hrefSudin: string;
  hrefOperator: string;
  hrefPimpinan: string;
}

export const DUMMY_PEGAWAI_DISIPLIN: PegawaiDisiplin[] = [
  {
    nip: '19880210 201402 1 003',
    nama: 'Andi Saputra, S.Pd.',
    pangkat: 'III/b · Penata Muda Tk. I',
    jabatan: 'Guru Mapel Matematika',
    status: 'PNS',
    unitKerja: 'SMP Negeri 45 Jakarta'
  },
  {
    nip: '19830519 201001 1 008',
    nama: 'Yusuf Prakoso, S.Pd.',
    pangkat: 'III/c · Penata',
    jabatan: 'Guru Produktif TKJ',
    status: 'PNS',
    unitKerja: 'SMK Negeri 13 Jakarta'
  },
  {
    nip: '19900412 201503 2 011',
    nama: 'Rina Oktaviani, S.Pd.',
    pangkat: 'III/b · Penata Muda Tk. I',
    jabatan: 'Guru Mapel Bahasa Indonesia',
    status: 'PNS',
    unitKerja: 'SMK Negeri 13 Jakarta'
  }
];

export const JENIS_DUGAAN_OPTIONS: string[] = [
  'Ketidakhadiran tanpa keterangan',
  'Pelanggaran jam kerja / keterlambatan berulang',
  'Tidak melaksanakan tugas kedinasan',
  'Penyalahgunaan wewenang',
  'Pelanggaran kode etik / tata tertib'
];

export const HUKUMAN_BY_TINGKAT: Record<TingkatHukuman, string[]> = {
  Ringan: ['Teguran lisan', 'Teguran tertulis', 'Pernyataan tidak puas secara tertulis'],
  Sedang: [
    'Pemotongan tunjangan kinerja 25% selama 6 bulan',
    'Pemotongan tunjangan kinerja 25% selama 9 bulan',
    'Pemotongan tunjangan kinerja 25% selama 12 bulan'
  ],
  Berat: [
    'Penurunan jabatan setingkat lebih rendah selama 12 bulan',
    'Pembebasan dari jabatannya menjadi jabatan pelaksana selama 12 bulan',
    'Pemberhentian dengan hormat tidak atas permintaan sendiri sebagai PNS'
  ]
};

export const KASUS_DISIPLIN_LIST: KasusDisiplinItem[] = [
  {
    nomor: 'DSP-2026-0009',
    nama: 'Yusuf Prakoso, S.Pd.',
    sekolah: 'SMK Negeri 13 Jakarta',
    tahap: 'Verifikasi awal',
    tenggat: '20 Nov 2026',
    status: 'Registrasi',
    kategori: 'perlu_tindakan',
    hrefSudin: '/dashboard/sikap-disiplin/verifikasi',
    hrefOperator: '/dashboard/sikap-disiplin/verifikasi',
    hrefPimpinan: '/dashboard/sikap-disiplin/verifikasi'
  },
  {
    nomor: 'DSP-2026-0008',
    nama: 'Lina Marlina, S.Pd.Gr.',
    sekolah: 'SD Negeri Rawa Buaya 09',
    tahap: 'Menunggu kelengkapan sekolah',
    tenggat: '18 Nov 2026',
    status: 'Perlu Kelengkapan',
    kategori: 'berjalan',
    hrefSudin: '/dashboard/sikap-disiplin/lengkapi',
    hrefOperator: '/dashboard/sikap-disiplin/lengkapi',
    hrefPimpinan: '/dashboard/sikap-disiplin/lengkapi'
  },
  {
    nomor: 'DSP-2026-0007',
    nama: 'Andi Saputra, S.Pd.',
    sekolah: 'SMP Negeri 45 Jakarta',
    tahap: 'Laporan pelaksanaan',
    tenggat: '20 Nov 2026',
    status: 'Tindak Lanjut',
    kategori: 'berjalan',
    hrefSudin: '/dashboard/sikap-disiplin/tindak-lanjut',
    hrefOperator: '/dashboard/sikap-disiplin/status',
    hrefPimpinan: '/dashboard/sikap-disiplin/keputusan'
  },
  {
    nomor: 'DSP-2026-0006',
    nama: 'Hendri Wijaya, S.Pd., M.Pd.',
    sekolah: 'SMA Negeri 16 Jakarta',
    tahap: 'Keputusan pimpinan',
    tenggat: '24 Nov 2026',
    status: 'Menunggu Keputusan',
    kategori: 'berjalan',
    hrefSudin: '/dashboard/sikap-disiplin/keputusan',
    hrefOperator: '/dashboard/sikap-disiplin/keputusan',
    hrefPimpinan: '/dashboard/sikap-disiplin/keputusan'
  },
  {
    nomor: 'DSP-2026-0005',
    nama: 'Bambang Suryadi',
    sekolah: 'SD Negeri Kembangan Selatan 05',
    tahap: 'Rekomendasi hukuman',
    tenggat: '17 Nov 2026',
    status: 'Pemeriksaan',
    kategori: 'perlu_tindakan',
    hrefSudin: '/dashboard/sikap-disiplin/rekomendasi',
    hrefOperator: '/dashboard/sikap-disiplin/rekomendasi',
    hrefPimpinan: '/dashboard/sikap-disiplin/rekomendasi'
  },
  {
    nomor: 'DSP-2026-0004',
    nama: 'Rina Oktaviani, S.Pd.',
    sekolah: 'SMK Negeri 13 Jakarta',
    tahap: 'Pemanggilan & BAP',
    tenggat: '27 Nov 2026',
    status: 'Pemeriksaan',
    kategori: 'berjalan',
    hrefSudin: '/dashboard/sikap-disiplin/pemeriksaan',
    hrefOperator: '/dashboard/sikap-disiplin/pemeriksaan',
    hrefPimpinan: '/dashboard/sikap-disiplin/pemeriksaan'
  },
  {
    nomor: 'DSP-2026-0003',
    nama: 'Teguh Santoso, S.Pd.',
    sekolah: 'SMA Negeri 16 Jakarta',
    tahap: 'Ditutup',
    tenggat: '—',
    status: 'Selesai',
    kategori: 'selesai',
    hrefSudin: '/dashboard/sikap-disiplin/status',
    hrefOperator: '/dashboard/sikap-disiplin/status',
    hrefPimpinan: '/dashboard/sikap-disiplin/status'
  },
  {
    nomor: 'DSP-2026-0002',
    nama: 'Maria Ulfa, S.Pd.I.',
    sekolah: 'SD Negeri Rawa Buaya 09',
    tahap: 'Ditutup',
    tenggat: '—',
    status: 'Selesai',
    kategori: 'selesai',
    hrefSudin: '/dashboard/sikap-disiplin/status',
    hrefOperator: '/dashboard/sikap-disiplin/status',
    hrefPimpinan: '/dashboard/sikap-disiplin/status'
  },
  {
    nomor: 'DSP-2026-0001',
    nama: 'Agus Setiawan',
    sekolah: 'SMP Negeri 45 Jakarta',
    tahap: 'Verifikasi awal: tidak layak',
    tenggat: '—',
    status: 'Tidak Dilanjutkan',
    kategori: 'selesai',
    hrefSudin: '/dashboard/sikap-disiplin/verifikasi',
    hrefOperator: '/dashboard/sikap-disiplin/verifikasi',
    hrefPimpinan: '/dashboard/sikap-disiplin/verifikasi'
  }
];
