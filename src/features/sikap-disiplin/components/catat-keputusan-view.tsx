'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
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

const STEPPER_STEPS: DisiplinStep[] = [
  { id: 1, title: 'Laporan sekolah', status: 'completed' },
  { id: 2, title: 'Verifikasi awal', status: 'completed' },
  { id: 3, title: 'Pemeriksaan & rekomendasi', subtitle: 'Di luar sistem', status: 'completed' },
  { id: 4, title: 'Keputusan pimpinan', status: 'completed' },
  { id: 5, title: 'Tindak lanjut & penutupan', subtitle: 'Anda', status: 'active' }
];

const JENIS_HUKUMAN_FINAL_OPTIONS = [
  'Sedang · Pemotongan tunjangan kinerja 25% selama 6 bulan',
  'Sedang · Pemotongan tunjangan kinerja 25% selama 9 bulan',
  'Ringan · Teguran tertulis',
  'Berat · Penurunan jabatan setingkat lebih rendah selama 12 bulan'
];

export function CatatKeputusanView() {
  const router = useRouter();
  const [nomorKeputusan, setNomorKeputusan] = useState('e-0587/KP.04.01');
  const [tanggalKeputusan, setTanggalKeputusan] = useState('10 Nov 2026');
  const [jenisHukuman, setJenisHukuman] = useState(JENIS_HUKUMAN_FINAL_OPTIONS[0]);
  const [idisRecorded, setIdisRecorded] = useState(true);
  const [upayaAdministratif, setUpayaAdministratif] = useState<'Tidak ada' | 'Ada'>('Tidak ada');
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const handleCloseCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!idisRecorded) {
      toast.error("Tandai pencatatan hukuman di I'DIS BKN terlebih dahulu");
      return;
    }
    toast.success('Kasus DSP-2026-0007 berhasil ditutup dan diarsipkan');
    router.push('/dashboard/sikap-disiplin');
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
              Catat keputusan & tutup kasus
            </h1>
            <KasusStatusBadge status='Tindak Lanjut' />
          </div>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            DSP-2026-0007 · Andi Saputra, S.Pd.
          </p>
        </div>
        <AksesTerbatasBadge />
      </div>

      <MobileDisiplinProgress currentStep={5} label='Tindak lanjut & penutupan' />

      <form
        onSubmit={handleCloseCase}
        className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
      >
        {/* Left Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Card 1: Keputusan final */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <h2 className='text-base font-bold text-slate-900'>Keputusan final</h2>

            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
              <div>
                <label
                  htmlFor='nomor-keputusan'
                  className='block text-xs font-semibold text-slate-700 mb-1.5'
                >
                  Nomor keputusan <span className='text-rose-500'>*</span>
                </label>
                <input
                  id='nomor-keputusan'
                  type='text'
                  value={nomorKeputusan}
                  onChange={(e) => setNomorKeputusan(e.target.value)}
                  className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                />
              </div>

              <div>
                <label
                  htmlFor='tanggal-keputusan'
                  className='block text-xs font-semibold text-slate-700 mb-1.5'
                >
                  Tanggal keputusan <span className='text-rose-500'>*</span>
                </label>
                <div className='relative'>
                  <Icons.calendar className='absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400' />
                  <input
                    id='tanggal-keputusan'
                    type='text'
                    value={tanggalKeputusan}
                    onChange={(e) => setTanggalKeputusan(e.target.value)}
                    className='w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor='jenis-hukuman-final'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Jenis hukuman <span className='text-rose-500'>*</span>
              </label>
              <select
                id='jenis-hukuman-final'
                value={jenisHukuman}
                onChange={(e) => setJenisHukuman(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
              >
                {JENIS_HUKUMAN_FINAL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <DokumenRow
              variant='valid'
              title='Bukti penyampaian keputusan kepada pegawai'
              subtitle='tanda-terima-keputusan.pdf · Diterima pegawai 12 Nov 2026'
              trailing={
                <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-[#15803d] border border-[#bde8d0] text-xs font-semibold'>
                  <Icons.circleCheck className='w-3.5 h-3.5' />
                  Valid
                </span>
              }
            />
          </div>

          {/* Card 2: Pencatatan di I'DIS BKN */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-3'>
            <div className='flex items-center justify-between gap-2'>
              <h2 className='text-base font-bold text-slate-900'>Pencatatan di I&apos;DIS BKN</h2>
              <span className='inline-flex items-center px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-semibold shrink-0'>
                Di luar sistem
              </span>
            </div>

            <p className='text-xs text-slate-500'>
              Khusus PNS. Catat hukuman di aplikasi I&apos;DIS BKN, lalu tandai di sini.
            </p>

            <div className='bg-[#f4f7f8] rounded-xl p-4 border border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
              <div>
                <p className='text-xs sm:text-sm font-bold text-slate-900'>
                  Hukuman dicatat di I&apos;DIS BKN
                </p>
                <p className='text-xs text-slate-500 mt-0.5'>
                  {idisRecorded
                    ? 'Ditandai Bimo Rajendra · 13 Nov 2026, 08.40'
                    : 'Belum ditandai tercatat di I’DIS BKN'}
                </p>
              </div>
              <button
                type='button'
                onClick={() => {
                  const next = !idisRecorded;
                  setIdisRecorded(next);
                  toast.info(
                    next
                      ? "Status pencatatan I'DIS BKN ditandai selesai"
                      : "Status pencatatan I'DIS BKN dibatalkan"
                  );
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors self-start sm:self-center shrink-0',
                  idisRecorded
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                )}
              >
                {idisRecorded ? (
                  <>
                    <Icons.circleCheck className='w-3.5 h-3.5' />
                    <span>Sudah dicatat</span>
                  </>
                ) : (
                  <span>Tandai dicatat</span>
                )}
              </button>
            </div>
          </div>

          {/* Card 3: Laporan pelaksanaan dari sekolah */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <div className='flex items-center justify-between gap-2'>
              <h2 className='text-base font-bold text-slate-900'>
                Laporan pelaksanaan dari sekolah
              </h2>
              <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold shrink-0'>
                <Icons.circleCheck className='w-3.5 h-3.5' />
                Diterima
              </span>
            </div>

            <DokumenRow
              title='Laporan pelaksanaan hukuman disiplin'
              subtitle='laporan-pelaksanaan-SMPN45.pdf · Dikirim Dedi Kurniawan · 13 Nov 2026'
              onPreview={() =>
                setPreviewDoc({
                  title: 'Laporan pelaksanaan hukuman disiplin',
                  fileName: 'laporan-pelaksanaan-SMPN45.pdf',
                  meta: '640 KB · Dikirim Dedi Kurniawan · 13 Nov 2026',
                  pages: 2
                })
              }
            />

            <div>
              <p className='text-xs font-semibold text-slate-700 mb-2'>
                Upaya administratif oleh pegawai
              </p>
              <RadioPillGroup
                options={['Tidak ada', 'Ada'] as const}
                value={upayaAdministratif}
                onChange={setUpayaAdministratif}
              />
            </div>

            {upayaAdministratif === 'Tidak ada' && idisRecorded ? (
              <div className='bg-[#e8f7ef] border border-[#bde8d0] rounded-xl p-4 flex items-start gap-3'>
                <Icons.circleCheck className='w-5 h-5 text-[#15803d] shrink-0 mt-0.5' />
                <div>
                  <p className='text-xs sm:text-sm font-bold text-[#14532d]'>
                    Semua tindak lanjut selesai
                  </p>
                  <p className='text-xs text-[#166534] mt-0.5'>
                    Tutup kasus untuk mengarsipkan berkas.
                  </p>
                </div>
              </div>
            ) : (
              <div className='bg-[#fdf6df] border border-[#f5e3a4] rounded-xl p-4 flex items-start gap-3'>
                <Icons.alertCircle className='w-5 h-5 text-amber-800 shrink-0 mt-0.5' />
                <div>
                  <p className='text-xs sm:text-sm font-bold text-amber-950'>
                    {upayaAdministratif === 'Ada'
                      ? 'Pegawai mengajukan upaya administratif'
                      : "Pencatatan I'DIS BKN belum ditandai"}
                  </p>
                  <p className='text-xs text-amber-800 mt-0.5'>
                    {upayaAdministratif === 'Ada'
                      ? 'Kasus tetap dapat ditutup atau ditindaklanjuti sesuai hasil banding administratif.'
                      : "Pastikan hukuman sudah dicatat pada I'DIS BKN sebelum menutup kasus."}
                  </p>
                </div>
              </div>
            )}

            <div className='flex justify-end'>
              <button
                type='submit'
                className='inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs'
              >
                <Icons.archive className='w-4 h-4' />
                <span>Tutup kasus</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className='lg:col-span-4 space-y-6'>
          <div className='bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4'>
            <h3 className='text-base font-bold text-slate-900'>Tenggat & pengingat</h3>
            <div className='space-y-3'>
              <div>
                <p className='text-xs text-slate-500'>Masa hukuman</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>1 Des 2026 – 31 Mei 2027</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Batas upaya administratif</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  12 Nov 2026 · lewat, tidak ada
                </p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Pengingat berikutnya</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  1 Jun 2027 · konfirmasi akhir masa hukuman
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
