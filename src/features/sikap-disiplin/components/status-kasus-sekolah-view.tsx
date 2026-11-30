'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Icons } from '@/components/icons';
import { toast } from 'sonner';
import { DisiplinStep, DokumenPreviewItem } from '../types';
import {
  AksesTerbatasBadge,
  DisiplinStepper,
  DokumenPreviewModal,
  DokumenRow,
  KasusStatusBadge,
  MobileDisiplinProgress
} from './disiplin-shared';

const STEPPER_STEPS: DisiplinStep[] = [
  { id: 1, title: 'Laporan sekolah', status: 'completed' },
  { id: 2, title: 'Verifikasi awal', status: 'completed' },
  { id: 3, title: 'Pemeriksaan & rekomendasi', subtitle: 'Di luar sistem', status: 'completed' },
  { id: 4, title: 'Keputusan pimpinan', status: 'completed' },
  {
    id: 5,
    title: 'Tindak lanjut & selesai',
    subtitle: 'Anda · laporan pelaksanaan',
    status: 'active'
  }
];

export function StatusKasusSekolahView() {
  const [catatan, setCatatan] = useState(
    'Keputusan telah disampaikan kepada yang bersangkutan pada 12 Nov 2026. Pembinaan lanjutan dijadwalkan bulanan oleh Kepala Sekolah.'
  );
  const [submitted, setSubmitted] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catatan.trim()) {
      toast.error('Mohon isi catatan pelaksanaan untuk Sudin');
      return;
    }
    setSubmitted(true);
    toast.success('Laporan pelaksanaan berhasil dikirim ke Sudin');
  };

  return (
    <div className='w-full max-w-[1360px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6'>
      <div>
        <Link
          href='/dashboard/sikap-disiplin'
          className='inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#005060] hover:text-[#003d4a] transition-colors'
        >
          <Icons.arrowLeft className='w-4 h-4' />
          <span>Kembali ke Sikap Disiplin</span>
        </Link>
      </div>

      <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-3'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'>
              Status kasus
            </h1>
            <KasusStatusBadge status={submitted ? 'Selesai' : 'Tindak Lanjut'} />
          </div>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            DSP-2026-0007 · Andi Saputra, S.Pd.
          </p>
        </div>
        <AksesTerbatasBadge />
      </div>

      <MobileDisiplinProgress currentStep={5} label='Tindak lanjut & selesai' />

      <div className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
        {/* Left Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Card 1: Tugas sekolah */}
          <form
            onSubmit={handleSubmit}
            className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'
          >
            <h2 className='text-base font-bold text-slate-900'>Tugas sekolah</h2>

            {submitted ? (
              <div className='bg-[#e8f7ef] border border-[#bde8d0] rounded-xl p-4 flex items-start gap-3'>
                <Icons.circleCheck className='w-5 h-5 text-[#15803d] shrink-0 mt-0.5' />
                <div>
                  <p className='text-xs sm:text-sm font-bold text-[#14532d]'>
                    Laporan pelaksanaan sudah dikirim ke Sudin
                  </p>
                  <p className='text-xs text-[#166534] mt-0.5'>
                    Sudin akan memverifikasi dan menutup kasus DSP-2026-0007.
                  </p>
                </div>
              </div>
            ) : (
              <div className='bg-[#fdf6df] border border-[#f5e3a4] rounded-xl p-4 flex items-start gap-3'>
                <Icons.alertCircle className='w-5 h-5 text-amber-800 shrink-0 mt-0.5' />
                <div>
                  <p className='text-xs sm:text-sm font-bold text-amber-950'>
                    Kirim laporan pelaksanaan paling lambat 20 Nov 2026
                  </p>
                  <p className='text-xs text-amber-800 mt-0.5'>
                    Laporkan bahwa keputusan sudah disampaikan dan dijalankan di sekolah.
                  </p>
                </div>
              </div>
            )}

            <DokumenRow
              title='Laporan pelaksanaan hukuman disiplin'
              subtitle={`laporan-pelaksanaan-SMPN45.pdf · 640 KB · ${
                submitted ? 'terkirim' : 'siap dikirim'
              }`}
              onPreview={() =>
                setPreviewDoc({
                  title: 'Laporan pelaksanaan hukuman disiplin',
                  fileName: 'laporan-pelaksanaan-SMPN45.pdf',
                  meta: '640 KB · 2 halaman',
                  pages: 2
                })
              }
            />

            <div>
              <label
                htmlFor='catatan-sudin'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Catatan untuk Sudin
              </label>
              <textarea
                id='catatan-sudin'
                rows={3}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060] leading-relaxed'
              />
            </div>

            <div className='flex justify-end'>
              <button
                type='submit'
                disabled={submitted}
                className='inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs'
              >
                <Icons.send className='w-4 h-4' />
                <span>{submitted ? 'Laporan terkirim' : 'Kirim laporan pelaksanaan'}</span>
              </button>
            </div>
          </form>

          {/* Card 2: Keputusan final */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <div className='flex items-center justify-between gap-2'>
              <h2 className='text-base font-bold text-slate-900'>Keputusan final</h2>
              <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold shrink-0'>
                <Icons.circleCheck className='w-3.5 h-3.5' />
                Sanksi Ditetapkan
              </span>
            </div>

            <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
              <div>
                <p className='text-xs text-slate-500'>Nomor keputusan</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>e-0587/KP.04.01</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Tanggal</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>10 Nov 2026</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Masa hukuman</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>1 Des 2026 – 31 Mei 2027</p>
              </div>
            </div>

            <div>
              <p className='text-xs text-slate-500'>Jenis hukuman</p>
              <p className='text-sm font-bold text-slate-900 mt-0.5'>
                Hukuman disiplin sedang · Pemotongan tunjangan kinerja 25% selama 6 bulan
              </p>
            </div>

            <div className='flex justify-end pt-1'>
              <button
                type='button'
                onClick={() => toast.success('Mengunduh salinan keputusan e-0587/KP.04.01.pdf...')}
                className='inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors shadow-2xs'
              >
                <Icons.download className='w-4 h-4' />
                <span>Unduh salinan keputusan</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className='lg:col-span-4 space-y-6'>
          <DisiplinStepper
            steps={STEPPER_STEPS}
            footerNote='Rincian pemeriksaan dan BAP hanya untuk Sudin.'
          />

          <div className='bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-3'>
            <h3 className='text-base font-bold text-slate-900'>Pertanyaan tentang kasus</h3>
            <p className='text-xs text-slate-500 leading-relaxed'>
              Hubungi admin Sudin untuk pertanyaan tentang kasus ini.
            </p>
            <div>
              <p className='text-sm font-bold text-slate-900'>Bimo Rajendra</p>
              <p className='text-xs text-slate-500 mt-0.5'>
                Staf Sudin · bimo.rajendra@example.com
              </p>
            </div>
          </div>
        </div>
      </div>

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
