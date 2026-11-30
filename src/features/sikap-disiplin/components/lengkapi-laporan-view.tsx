'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/icons';
import { toast } from 'sonner';
import { DisiplinStep, DokumenPreviewItem } from '../types';
import {
  AksesTerbatasBadge,
  DisiplinStepper,
  DokumenPreviewModal,
  DokumenRow,
  KasusStatusBadge,
  MobileDisiplinProgress,
  UploadSlotRow
} from './disiplin-shared';

const STEPPER_STEPS: DisiplinStep[] = [
  { id: 1, title: 'Laporan sekolah', status: 'completed' },
  { id: 2, title: 'Perlu kelengkapan', subtitle: 'Anda', status: 'warning' },
  { id: 3, title: 'Pemeriksaan & rekomendasi', subtitle: 'Di luar sistem', status: 'pending' },
  { id: 4, title: 'Keputusan pimpinan', status: 'pending' },
  { id: 5, title: 'Tindak lanjut & selesai', status: 'pending' }
];

export function LengkapiLaporanView() {
  const router = useRouter();
  const [extraFile, setExtraFile] = useState<{ name: string; meta: string } | null>(null);
  const [tanggapan, setTanggapan] = useState(
    'Rekap presensi telah ditandatangani Kepala Sekolah dan dilampirkan ulang. Notula pembinaan 10 Juni 2026 terlampir sesuai buku pembinaan sekolah.'
  );
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tanggapan.trim()) {
      toast.error('Mohon isi tanggapan untuk Sudin');
      return;
    }
    toast.success('Kelengkapan berkas berhasil dikirim ulang ke Sudin');
    router.push('/dashboard/sikap-disiplin/status');
  };

  return (
    <div className='w-full max-w-[1360px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6'>
      <div>
        <Link
          href='/dashboard/sikap-disiplin/status'
          className='inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#005060] hover:text-[#003d4a] transition-colors'
        >
          <Icons.arrowLeft className='w-4 h-4' />
          <span>Kembali ke status kasus</span>
        </Link>
      </div>

      <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-3'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'>
              Lengkapi laporan kasus
            </h1>
            <KasusStatusBadge status='Perlu Kelengkapan' />
          </div>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            DSP-2026-0007 · Andi Saputra, S.Pd.
          </p>
        </div>
        <AksesTerbatasBadge />
      </div>

      <MobileDisiplinProgress currentStep={2} label='Perlu kelengkapan' isWarning />

      <form onSubmit={handleSubmit} className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
        {/* Left Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Amber Deadline Alert */}
          <div className='bg-[#fdf6df] border border-[#f5e3a4] rounded-2xl p-4 sm:p-5 flex items-start gap-3'>
            <Icons.alertCircle className='w-5 h-5 text-amber-800 shrink-0 mt-0.5' />
            <div>
              <p className='text-xs sm:text-sm font-bold text-amber-950'>
                Lengkapi 2 dokumen paling lambat 22 Okt 2026
              </p>
              <p className='text-xs text-amber-800 mt-0.5'>
                Diminta Bimo Rajendra (Sudin) pada 12 Okt 2026.
              </p>
            </div>
          </div>

          {/* Dokumen yang diminta */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <h2 className='text-base font-bold text-slate-900'>Dokumen yang diminta</h2>

            <div className='space-y-3'>
              <DokumenRow
                title='1. Rekap presensi bertanda tangan Kepala Sekolah'
                subtitle='rekap-presensi-2026-ttd.pdf · 1,4 MB · diunggah 14 Okt'
                onPreview={() =>
                  setPreviewDoc({
                    title: '1. Rekap presensi bertanda tangan Kepala Sekolah',
                    fileName: 'rekap-presensi-2026-ttd.pdf',
                    meta: '1,4 MB · diunggah 14 Okt',
                    pages: 4
                  })
                }
              />

              <DokumenRow
                title='2. Notula pembinaan lisan 10 Juni 2026'
                subtitle='notula-pembinaan-10062026.pdf · 380 KB · diunggah 14 Okt'
                onPreview={() =>
                  setPreviewDoc({
                    title: '2. Notula pembinaan lisan 10 Juni 2026',
                    fileName: 'notula-pembinaan-10062026.pdf',
                    meta: '380 KB · diunggah 14 Okt',
                    pages: 2
                  })
                }
              />

              <UploadSlotRow
                title='Dokumen tambahan (opsional)'
                subtitle='PDF, maks. 2 MB · seret file atau pilih'
                uploadedFileName={extraFile?.name}
                uploadedFileMeta={extraFile?.meta}
                onSelectFile={(name, meta) => setExtraFile({ name, meta })}
              />
            </div>
          </div>

          {/* Tanggapan untuk Sudin */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <h2 className='text-base font-bold text-slate-900'>Tanggapan untuk Sudin</h2>

            <div>
              <label
                htmlFor='tanggapan-sudin'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Tanggapan <span className='text-rose-500'>*</span>
              </label>
              <textarea
                id='tanggapan-sudin'
                rows={3}
                value={tanggapan}
                onChange={(e) => setTanggapan(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060] leading-relaxed'
              />
            </div>

            <div className='flex justify-end'>
              <button
                type='submit'
                className='inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs'
              >
                <Icons.send className='w-4 h-4' />
                <span>Kirim ulang</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className='lg:col-span-4 space-y-6'>
          <div className='bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4'>
            <h3 className='text-base font-bold text-slate-900'>Ringkasan kasus</h3>
            <div className='space-y-3'>
              <div>
                <p className='text-xs text-slate-500'>NIP</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>19880210 201402 1 003</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Jenis dugaan</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  Ketidakhadiran tanpa keterangan · 12 hari kerja
                </p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Dilaporkan</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  8 Okt 2026 oleh Dedi Kurniawan
                </p>
              </div>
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
