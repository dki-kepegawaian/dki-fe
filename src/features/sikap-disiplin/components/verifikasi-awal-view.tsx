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
  RadioPillGroup
} from './disiplin-shared';

type KeputusanVerifikasi = 'Layak diproses' | 'Perlu kelengkapan' | 'Tidak layak';

interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  warningText?: string;
}

const INITIAL_CHECKLIST: ChecklistItem[] = [
  {
    id: 'identitas',
    label: 'Identitas pegawai sesuai data kepegawaian',
    checked: true
  },
  {
    id: 'kronologi',
    label: 'Kronologi jelas dan bertanggal',
    checked: true
  },
  {
    id: 'bukti',
    label: 'Bukti awal memadai',
    checked: false,
    warningText: 'Rekap presensi belum disahkan Kepala Sekolah; notula pembinaan belum dilampirkan'
  },
  {
    id: 'kewenangan',
    label: 'Kasus dalam kewenangan Sudin Jakarta Barat',
    checked: true
  }
];

const KRONOLOGI_RINGKASAN = [
  { tanggal: '13 Mar 2026', uraian: 'Tidak hadir tanpa keterangan 3 hari kerja' },
  { tanggal: '10 Jun 2026', uraian: 'Pembinaan lisan oleh Kepala Sekolah' },
  { tanggal: '7 Okt 2026', uraian: 'Rekap presensi: total 12 hari kerja tanpa keterangan' }
];

const STEPPER_STEPS: DisiplinStep[] = [
  { id: 1, title: 'Laporan sekolah', status: 'completed' },
  { id: 2, title: 'Verifikasi awal', subtitle: 'Anda', status: 'active' },
  { id: 3, title: 'Pemeriksaan & rekomendasi', subtitle: 'Di luar sistem', status: 'pending' },
  { id: 4, title: 'Keputusan pimpinan', status: 'pending' },
  { id: 5, title: 'Tindak lanjut & selesai', status: 'pending' }
];

export function VerifikasiAwalView() {
  const router = useRouter();
  const [checklist, setChecklist] = useState<ChecklistItem[]>(INITIAL_CHECKLIST);
  const [keputusan, setKeputusan] = useState<KeputusanVerifikasi>('Perlu kelengkapan');
  const [daftarKekurangan, setDaftarKekurangan] = useState(
    '1. Rekap presensi Januari–Oktober 2026 yang ditandatangani Kepala Sekolah.\n2. Notula atau catatan pembinaan lisan tanggal 10 Juni 2026.'
  );
  const [batasWaktu, setBatasWaktu] = useState('22 Okt 2026 · 10 hari kerja');
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const toggleCheck = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (keputusan === 'Perlu kelengkapan') {
      if (!daftarKekurangan.trim()) {
        toast.error('Mohon tuliskan daftar kekurangan berkas');
        return;
      }
      toast.success('Permintaan kelengkapan dikirim ke operator sekolah');
      router.push('/dashboard/sikap-disiplin/lengkapi');
      return;
    }

    if (keputusan === 'Layak diproses') {
      toast.success('Kasus dinyatakan layak diproses dan dilanjutkan ke pemeriksaan');
      router.push('/dashboard/sikap-disiplin/pemeriksaan');
      return;
    }

    toast.info('Kasus ditutup pada tahap verifikasi awal');
    router.push('/dashboard/sikap-disiplin');
  };

  const submitLabel =
    keputusan === 'Perlu kelengkapan'
      ? 'Minta kelengkapan ke sekolah'
      : keputusan === 'Layak diproses'
        ? 'Lanjut ke pemeriksaan'
        : 'Tutup kasus';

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
              Verifikasi awal kasus
            </h1>
            <KasusStatusBadge status='Registrasi' />
          </div>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            DSP-2026-0007 · Andi Saputra, S.Pd.
          </p>
        </div>
        <AksesTerbatasBadge />
      </div>

      <MobileDisiplinProgress currentStep={2} label='Verifikasi awal' />

      <form onSubmit={handleSubmit} className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
        {/* Left Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Card 1: Ringkasan laporan sekolah */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-2'>
              <h2 className='text-base font-bold text-slate-900'>Ringkasan laporan sekolah</h2>
              <span className='text-xs text-slate-400'>
                Dikirim 8 Okt 2026, 10.24 oleh Dedi Kurniawan
              </span>
            </div>

            <div>
              <p className='text-xs text-slate-500'>Jenis dugaan</p>
              <p className='text-sm font-bold text-slate-900 mt-0.5'>
                Ketidakhadiran tanpa keterangan
              </p>
            </div>

            <p className='text-xs sm:text-sm text-slate-700 leading-relaxed'>
              Berdasarkan rekap presensi sekolah, yang bersangkutan tercatat tidak hadir tanpa
              keterangan selama 12 hari kerja dalam periode Januari–Oktober 2026. Sekolah telah
              melakukan pembinaan lisan pada Juni 2026.
            </p>

            <div className='bg-[#f4f7f8] rounded-xl p-4 space-y-2.5 border border-slate-200/50'>
              <p className='text-xs font-semibold text-slate-500'>Kronologi</p>
              <div className='space-y-2'>
                {KRONOLOGI_RINGKASAN.map((item) => (
                  <div
                    key={item.tanggal}
                    className='flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 text-xs sm:text-sm'
                  >
                    <span className='font-semibold text-slate-700 sm:w-28 shrink-0'>
                      {item.tanggal}
                    </span>
                    <span className='text-slate-700'>{item.uraian}</span>
                  </div>
                ))}
              </div>
            </div>

            <DokumenRow
              title='Rekap presensi Januari–Oktober 2026'
              subtitle='rekap-presensi-2026.pdf · Tanpa tanda tangan Kepala Sekolah'
              onPreview={() =>
                setPreviewDoc({
                  title: 'Rekap presensi Januari–Oktober 2026',
                  fileName: 'rekap-presensi-2026.pdf',
                  meta: 'Tanpa tanda tangan Kepala Sekolah · 1,2 MB',
                  pages: 4
                })
              }
            />
          </div>

          {/* Card 2: Daftar periksa verifikasi */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5'>
            <h2 className='text-base font-bold text-slate-900'>Daftar periksa verifikasi</h2>

            <div className='space-y-3'>
              {checklist.map((item) => (
                <label key={item.id} className='flex items-start gap-3 cursor-pointer'>
                  <input
                    type='checkbox'
                    checked={item.checked}
                    onChange={() => toggleCheck(item.id)}
                    className='mt-0.5 w-4 h-4 rounded border-slate-300 bg-white accent-[#005060] [color-scheme:light] focus:ring-[#005060]'
                  />
                  <div>
                    <span className='text-xs sm:text-sm font-medium text-slate-800 block'>
                      {item.label}
                    </span>
                    {!item.checked && item.warningText && (
                      <span className='text-xs text-amber-700 mt-0.5 block'>
                        {item.warningText}
                      </span>
                    )}
                  </div>
                </label>
              ))}
            </div>

            <div className='border-t border-slate-100 pt-5 space-y-4'>
              <div>
                <p className='text-xs font-semibold text-slate-700 mb-2'>
                  Keputusan verifikasi awal
                </p>
                <RadioPillGroup
                  options={['Layak diproses', 'Perlu kelengkapan', 'Tidak layak'] as const}
                  value={keputusan}
                  onChange={setKeputusan}
                />
              </div>

              <div>
                <label
                  htmlFor='daftar-kekurangan'
                  className='block text-xs font-semibold text-slate-700 mb-1.5'
                >
                  {keputusan === 'Layak diproses'
                    ? 'Catatan verifikasi (opsional)'
                    : keputusan === 'Tidak layak'
                      ? 'Alasan tidak layak'
                      : 'Daftar kekurangan'}{' '}
                  {keputusan !== 'Layak diproses' && <span className='text-rose-500'>*</span>}
                </label>
                <textarea
                  id='daftar-kekurangan'
                  rows={3}
                  value={daftarKekurangan}
                  onChange={(e) => setDaftarKekurangan(e.target.value)}
                  className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060] leading-relaxed'
                />
              </div>

              {keputusan === 'Perlu kelengkapan' && (
                <div className='sm:max-w-sm'>
                  <label
                    htmlFor='batas-waktu-kelengkapan'
                    className='block text-xs font-semibold text-slate-700 mb-1.5'
                  >
                    Batas waktu kelengkapan
                  </label>
                  <div className='relative'>
                    <Icons.calendar className='absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400' />
                    <input
                      id='batas-waktu-kelengkapan'
                      type='text'
                      value={batasWaktu}
                      onChange={(e) => setBatasWaktu(e.target.value)}
                      className='w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                    />
                  </div>
                </div>
              )}

              <div className='flex justify-end pt-1'>
                <button
                  type='submit'
                  className='inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs'
                >
                  <Icons.send className='w-4 h-4' />
                  <span>{submitLabel}</span>
                </button>
              </div>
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
                <p className='text-xs text-slate-500'>Pelapor</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  Dedi Kurniawan, operator sekolah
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
