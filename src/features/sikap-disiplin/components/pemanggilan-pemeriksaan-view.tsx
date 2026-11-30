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
  { id: 2, title: 'Verifikasi awal', status: 'completed' },
  {
    id: 3,
    title: 'Pemeriksaan & rekomendasi',
    subtitle: 'Anda · BAP di luar sistem',
    status: 'active'
  },
  { id: 4, title: 'Keputusan pimpinan', status: 'pending' },
  { id: 5, title: 'Tindak lanjut & selesai', status: 'pending' }
];

export function PemanggilanPemeriksaanView() {
  const router = useRouter();
  const [nomorSurat, setNomorSurat] = useState('e-0412/KP.03.02');
  const [tanggalPemeriksaan, setTanggalPemeriksaan] = useState('Kamis, 29 Okt 2026 · 09.00 WIB');
  const [tanggapanFile, setTanggapanFile] = useState<{ name: string; meta: string } | null>(null);
  const [ringkasanHasil, setRingkasanHasil] = useState(
    'Pegawai mengakui 10 dari 12 hari ketidakhadiran. Untuk 2 hari (13 dan 16 Mar 2026) pegawai menyerahkan surat keterangan dokter yang belum pernah disampaikan ke sekolah.'
  );
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomorSurat.trim() || !ringkasanHasil.trim()) {
      toast.error('Mohon lengkapi nomor surat dan ringkasan hasil pemeriksaan');
      return;
    }
    toast.success('Hasil pemeriksaan berhasil disimpan');
    router.push('/dashboard/sikap-disiplin/rekomendasi');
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
              Pemanggilan & pemeriksaan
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
          {/* Card 1: Surat panggilan */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
              <h2 className='text-base font-bold text-slate-900'>Surat panggilan</h2>
              <button
                type='button'
                onClick={() =>
                  toast.info('Membuka draf Surat Panggilan di Generator Surat & Arsip')
                }
                className='inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors self-start sm:self-center'
              >
                <Icons.fileDescription className='w-4 h-4 text-slate-600' />
                <span>Buat dari Generator Surat</span>
              </button>
            </div>

            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
              <div>
                <label
                  htmlFor='nomor-surat-panggilan'
                  className='block text-xs font-semibold text-slate-700 mb-1.5'
                >
                  Nomor surat <span className='text-rose-500'>*</span>
                </label>
                <input
                  id='nomor-surat-panggilan'
                  type='text'
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                />
              </div>

              <div>
                <label
                  htmlFor='tanggal-pemeriksaan'
                  className='block text-xs font-semibold text-slate-700 mb-1.5'
                >
                  Tanggal pemeriksaan <span className='text-rose-500'>*</span>
                </label>
                <div className='relative'>
                  <Icons.calendar className='absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400' />
                  <input
                    id='tanggal-pemeriksaan'
                    type='text'
                    value={tanggalPemeriksaan}
                    onChange={(e) => setTanggalPemeriksaan(e.target.value)}
                    className='w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                  />
                </div>
              </div>
            </div>

            <div className='bg-[#e6f4f6]/70 border border-[#005060]/15 rounded-xl p-4 flex items-start gap-3'>
              <Icons.send className='w-4 h-4 text-[#005060] shrink-0 mt-0.5' />
              <div>
                <p className='text-xs sm:text-sm font-bold text-[#003d4a]'>
                  Pemanggilan dan BAP dilakukan di luar sistem
                </p>
                <p className='text-xs text-[#005060] mt-0.5'>
                  Serahkan surat dan tanda tangani BAP bersama pegawai, lalu unggah hasilnya di
                  sini.
                </p>
              </div>
            </div>
          </div>

          {/* Card 2: Hasil pemeriksaan */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <h2 className='text-base font-bold text-slate-900'>Hasil pemeriksaan</h2>

            <div className='space-y-3'>
              <DokumenRow
                title='Berita Acara Pemeriksaan (BAP) bertanda tangan'
                subtitle='BAP-DSP-2026-0007.pdf · 2 MB · 29 Okt 2026'
                onPreview={() =>
                  setPreviewDoc({
                    title: 'Berita Acara Pemeriksaan (BAP) bertanda tangan',
                    fileName: 'BAP-DSP-2026-0007.pdf',
                    meta: '2 MB · 29 Okt 2026',
                    pages: 5
                  })
                }
              />

              <UploadSlotRow
                title='Tanggapan tertulis pegawai'
                subtitle='Wajib sebelum rekomendasi · PDF, maks. 2 MB'
                uploadedFileName={tanggapanFile?.name}
                uploadedFileMeta={tanggapanFile?.meta}
                onSelectFile={(name, meta) => setTanggapanFile({ name, meta })}
              />

              <DokumenRow
                title='Bukti tambahan'
                subtitle='surat-keterangan-dokter-mar2026.pdf · Diserahkan pegawai saat klarifikasi'
                onPreview={() =>
                  setPreviewDoc({
                    title: 'Bukti tambahan',
                    fileName: 'surat-keterangan-dokter-mar2026.pdf',
                    meta: 'Diserahkan pegawai saat klarifikasi · 420 KB',
                    pages: 1
                  })
                }
              />
            </div>

            <div className='pt-1'>
              <label
                htmlFor='ringkasan-hasil-pemeriksaan'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Ringkasan hasil pemeriksaan <span className='text-rose-500'>*</span>
              </label>
              <textarea
                id='ringkasan-hasil-pemeriksaan'
                rows={3}
                value={ringkasanHasil}
                onChange={(e) => setRingkasanHasil(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060] leading-relaxed'
              />
            </div>

            <div className='flex justify-end'>
              <button
                type='submit'
                className='inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs'
              >
                <Icons.save className='w-4 h-4' />
                <span>Simpan hasil pemeriksaan</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className='lg:col-span-4 space-y-6'>
          <div className='bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4'>
            <h3 className='text-base font-bold text-slate-900'>Ringkasan</h3>
            <div className='space-y-3'>
              <div>
                <p className='text-xs text-slate-500'>NIP</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>19880210 201402 1 003</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Pangkat/golongan</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>III/b · Penata Muda Tk. I</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Unit kerja</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>SMP Negeri 45 Jakarta</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Tenggat pemeriksaan</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  6 Nov 2026 · 14 hari kerja lagi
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
