'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/icons';
import { toast } from 'sonner';
import { DisiplinStep, DokumenPreviewItem, HUKUMAN_BY_TINGKAT, TingkatHukuman } from '../types';
import {
  AksesTerbatasBadge,
  DisiplinStepper,
  DokumenPreviewModal,
  KasusStatusBadge,
  MobileDisiplinProgress,
  RadioPillGroup
} from './disiplin-shared';

const RINGKASAN_FAKTA = [
  'Rekap presensi bertanda tangan Kepala Sekolah mencatat 12 hari kerja tanpa keterangan pada Januari–Oktober 2026.',
  'Dalam BAP 29 Okt 2026, pegawai menyerahkan surat keterangan dokter untuk 2 hari (13 dan 16 Mar 2026); keterangan tersebut dapat diterima.',
  'Ketidakhadiran tanpa keterangan yang tidak terbantah: 10 hari kerja dalam satu tahun.',
  'Sekolah telah melakukan pembinaan lisan pada 10 Jun 2026.'
];

const DOKUMEN_PENDUKUNG: (DokumenPreviewItem & { subtitle: string })[] = [
  {
    title: 'Laporan & bukti awal',
    subtitle: '3 file · 14 Okt',
    fileName: 'laporan-dan-bukti-awal.pdf',
    meta: '3 file · 14 Okt 2026',
    pages: 6
  },
  {
    title: 'Surat panggilan',
    subtitle: 'e-0412/KP.03.02',
    fileName: 'surat-panggilan-e0412.pdf',
    meta: 'e-0412/KP.03.02 · 2 halaman',
    pages: 2
  },
  {
    title: 'BAP bertanda tangan',
    subtitle: '29 Okt 2026',
    fileName: 'BAP-DSP-2026-0007.pdf',
    meta: '2 MB · 29 Okt 2026',
    pages: 5
  },
  {
    title: 'Tanggapan tertulis pegawai',
    subtitle: '2 Nov 2026',
    fileName: 'tanggapan-pegawai.pdf',
    meta: '2 Nov 2026 · 2 halaman',
    pages: 2
  }
];

const STEPPER_STEPS: DisiplinStep[] = [
  { id: 1, title: 'Laporan sekolah', status: 'completed' },
  { id: 2, title: 'Verifikasi awal', status: 'completed' },
  {
    id: 3,
    title: 'Pemeriksaan & rekomendasi',
    subtitle: 'Anda · 9 hari kerja lagi',
    status: 'active'
  },
  { id: 4, title: 'Keputusan pimpinan', status: 'pending' },
  { id: 5, title: 'Tindak lanjut & selesai', status: 'pending' }
];

export function RekomendasiHukumanView() {
  const router = useRouter();
  const [tingkat, setTingkat] = useState<TingkatHukuman>('Sedang');
  const [jenisHukuman, setJenisHukuman] = useState(HUKUMAN_BY_TINGKAT.Sedang[0]);
  const [justifikasi, setJustifikasi] = useState(
    'Akumulasi 10 hari kerja tanpa keterangan dalam satu tahun berada pada rentang hukuman disiplin sedang. Pertimbangan meringankan: pegawai bersikap kooperatif dan mengakui ketidakhadiran saat pemeriksaan.'
  );
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const handleTingkatChange = (nextTingkat: TingkatHukuman) => {
    setTingkat(nextTingkat);
    setJenisHukuman(HUKUMAN_BY_TINGKAT[nextTingkat][0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!justifikasi.trim()) {
      toast.error('Mohon isi justifikasi rekomendasi hukuman');
      return;
    }
    toast.success('Rekomendasi hukuman diajukan ke pimpinan Sudin');
    router.push('/dashboard/sikap-disiplin/keputusan');
  };

  return (
    <div className='w-full max-w-[1360px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6'>
      <div>
        <Link
          href='/dashboard/sikap-disiplin'
          className='inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#005060] hover:text-[#003d4a] transition-colors'
        >
          <Icons.arrowLeft className='w-4 h-4' />
          <span>Kembali ke rekap kasus</span>
        </Link>
      </div>

      <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-3'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'>
              Rekomendasi hukuman
            </h1>
            <KasusStatusBadge status='Pemeriksaan' />
          </div>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            DSP-2026-0007 · Andi Saputra, S.Pd.
          </p>
        </div>
        <AksesTerbatasBadge />
      </div>

      <MobileDisiplinProgress currentStep={3} label='Pemeriksaan & rekomendasi' />

      <form onSubmit={handleSubmit} className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
        {/* Left Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Card 1: Ringkasan fakta */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <h2 className='text-base font-bold text-slate-900'>Ringkasan fakta</h2>
            <ul className='list-disc pl-5 space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed'>
              {RINGKASAN_FAKTA.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          {/* Card 2: Ketentuan yang dirujuk */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-3'>
            <h2 className='text-base font-bold text-slate-900'>Ketentuan yang dirujuk</h2>
            <div className='bg-[#f4f7f8] rounded-xl p-4 border border-slate-200/50 space-y-1.5'>
              <p className='text-xs sm:text-sm font-bold text-slate-900'>
                PP 94/2021 tentang Disiplin PNS — ketentuan kehadiran
              </p>
              <p className='text-xs text-slate-600 leading-relaxed'>
                Kewajiban masuk kerja dan menaati ketentuan jam kerja; tingkat hukuman ditentukan
                berdasarkan akumulasi hari tidak masuk kerja tanpa alasan yang sah dalam satu tahun.
              </p>
            </div>
          </div>

          {/* Card 3: Rekomendasi tingkat hukuman */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5'>
            <h2 className='text-base font-bold text-slate-900'>Rekomendasi tingkat hukuman</h2>

            <div>
              <p className='text-xs font-semibold text-slate-700 mb-2'>Tingkat hukuman</p>
              <RadioPillGroup
                options={['Ringan', 'Sedang', 'Berat'] as const}
                value={tingkat}
                onChange={handleTingkatChange}
              />
            </div>

            <div>
              <label
                htmlFor='jenis-hukuman-rekomendasi'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Jenis hukuman <span className='text-rose-500'>*</span>
              </label>
              <select
                id='jenis-hukuman-rekomendasi'
                value={jenisHukuman}
                onChange={(e) => setJenisHukuman(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
              >
                {HUKUMAN_BY_TINGKAT[tingkat].map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor='justifikasi-rekomendasi'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Justifikasi <span className='text-rose-500'>*</span>
              </label>
              <textarea
                id='justifikasi-rekomendasi'
                rows={3}
                value={justifikasi}
                onChange={(e) => setJustifikasi(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060] leading-relaxed'
              />
            </div>

            <div className='flex justify-end'>
              <button
                type='submit'
                className='inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs'
              >
                <Icons.send className='w-4 h-4' />
                <span>Ajukan ke pimpinan</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className='lg:col-span-4 space-y-6'>
          <div className='bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4'>
            <div className='flex items-center justify-between gap-2'>
              <h3 className='text-base font-bold text-slate-900'>Dokumen pendukung</h3>
              <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold shrink-0'>
                <Icons.circleCheck className='w-3 h-3' />
                4/4 lengkap
              </span>
            </div>

            <div className='space-y-2.5'>
              {DOKUMEN_PENDUKUNG.map((doc) => (
                <button
                  key={doc.title}
                  type='button'
                  onClick={() => setPreviewDoc(doc)}
                  className='w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 hover:bg-slate-50/70 transition-colors text-left'
                >
                  <div className='flex items-center gap-3 min-w-0'>
                    <div className='w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-500 shrink-0'>
                      <Icons.post className='w-4 h-4' />
                    </div>
                    <div className='min-w-0'>
                      <p className='text-xs font-bold text-slate-900 truncate'>{doc.title}</p>
                      <p className='text-[11px] text-slate-500 truncate'>{doc.subtitle}</p>
                    </div>
                  </div>
                  <Icons.eye className='w-4 h-4 text-[#005060] shrink-0' />
                </button>
              ))}
            </div>
          </div>

          <DisiplinStepper steps={STEPPER_STEPS} />
        </div>
      </form>

      <DokumenPreviewModal
        doc={previewDoc}
        open={previewDoc !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      />
    </div>
  );
}
