// Menu samping Teralur per peran (Figma v10: D02 staf, H1 operator, B1 pimpinan).
import type { Role } from '@/features/auth/utils/session';

export type NavIcon =
  | 'beranda'
  | 'tugas'
  | 'pengajuan'
  | 'notifikasi'
  | 'cuti'
  | 'pensiun'
  | 'kenaikan'
  | 'disiplin'
  | 'anjab'
  | 'surat'
  | 'dapodik'
  | 'kinerja'
  | 'data'
  | 'arsip'
  | 'rekap'
  | 'keputusan'
  | 'akun';

export interface NavLink {
  title: string;
  url: string;
  icon: NavIcon;
  /** Penghitung di kanan (diisi shell dari API). */
  counter?: 'tugas' | 'notifikasi' | 'keputusan';
  /** Awalan URL lain yang juga menandai item aktif. */
  match?: string[];
}

export interface NavGroup {
  label?: string;
  items: NavLink[];
}

const STAF: NavGroup[] = [
  {
    items: [
      { title: 'Beranda', url: '/dashboard', icon: 'beranda' },
      { title: 'Tugas Saya', url: '/dashboard/tugas', icon: 'tugas', counter: 'tugas' },
      { title: 'Daftar Pengajuan', url: '/dashboard/pengajuan', icon: 'pengajuan' }
    ]
  },
  {
    label: 'Layanan pegawai',
    items: [
      { title: 'Cuti', url: '/dashboard/cuti', icon: 'cuti' },
      { title: 'Pensiun', url: '/dashboard/pensiun', icon: 'pensiun' },
      { title: 'Kenaikan Pangkat', url: '/dashboard/kenaikan-pangkat', icon: 'kenaikan' },
      { title: 'Sikap Disiplin', url: '/dashboard/disiplin', icon: 'disiplin' }
    ]
  },
  {
    label: 'Data dan dokumen',
    items: [
      { title: 'Analisis Jabatan', url: '/dashboard/anjab', icon: 'anjab' },
      {
        title: 'Surat & Arsip',
        url: '/dashboard/surat',
        icon: 'surat',
        match: ['/dashboard/arsip']
      },
      { title: 'Layanan Dapodik', url: '/dashboard/dapodik', icon: 'dapodik' },
      { title: 'Kinerja P3K PW', url: '/dashboard/kinerja-p3k', icon: 'kinerja' },
      {
        title: 'Data sekolah & guru',
        url: '/dashboard/pendidik',
        icon: 'data',
        match: ['/dashboard/akun', '/dashboard/sekolah']
      }
    ]
  }
];

const OPERATOR: NavGroup[] = [
  {
    items: [
      { title: 'Beranda', url: '/dashboard', icon: 'beranda' },
      {
        title: 'Notifikasi',
        url: '/dashboard/notifikasi',
        icon: 'notifikasi',
        counter: 'notifikasi'
      }
    ]
  },
  {
    label: 'Pengajuan guru',
    items: [
      { title: 'Cuti', url: '/dashboard/cuti', icon: 'cuti' },
      { title: 'Pensiun', url: '/dashboard/pensiun', icon: 'pensiun' },
      { title: 'Kenaikan Pangkat', url: '/dashboard/kenaikan-pangkat', icon: 'kenaikan' },
      { title: 'Sikap Disiplin', url: '/dashboard/disiplin', icon: 'disiplin' }
    ]
  },
  {
    label: 'Layanan sekolah',
    items: [
      { title: 'Analisis Jabatan', url: '/dashboard/anjab', icon: 'anjab' },
      { title: 'Layanan Dapodik', url: '/dashboard/dapodik', icon: 'dapodik' },
      { title: 'Kinerja P3K PW', url: '/dashboard/kinerja-p3k', icon: 'kinerja' }
    ]
  },
  {
    label: 'Data',
    items: [
      { title: 'Data guru sekolah', url: '/dashboard/pendidik', icon: 'data' },
      { title: 'Arsip dokumen', url: '/dashboard/arsip', icon: 'arsip' }
    ]
  }
];

const PIMPINAN: NavGroup[] = [
  {
    items: [
      { title: 'Beranda', url: '/dashboard', icon: 'beranda' },
      {
        title: 'Keputusan',
        url: '/dashboard/keputusan',
        icon: 'keputusan',
        counter: 'keputusan'
      }
    ]
  },
  {
    label: 'Pantau',
    items: [
      { title: 'Sikap Disiplin', url: '/dashboard/disiplin', icon: 'disiplin' },
      { title: 'Rekap kepegawaian', url: '/dashboard/rekap', icon: 'rekap' }
    ]
  }
];

const ADMIN: NavGroup[] = [
  ...STAF,
  {
    label: 'Admin',
    items: [{ title: 'Kelola akun', url: '/dashboard/akun', icon: 'akun' }]
  }
];

export function navFor(role: Role | undefined): NavGroup[] {
  switch (role) {
    case 'operator_sekolah':
      return OPERATOR;
    case 'pimpinan':
      return PIMPINAN;
    case 'admin':
      return ADMIN;
    default:
      return STAF;
  }
}

export const ROLE_LABEL: Record<Role, string> = {
  staf_sudin: 'Staf Sudin',
  operator_sekolah: 'Operator Sekolah',
  pimpinan: 'Pimpinan Sudin',
  admin: 'Admin Sudin'
};
