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
  DokumenRow,
  KasusStatusBadge,
  MobileDisiplinProgress,
  RadioPillGroup
} from './disiplin-shared';

type KeputusanPimpinan = 'Setujui rekomendasi' | 'Ubah tingkat hukuman' | 'Kembalikan untuk telaah';

const STEPPER_STEPS: DisiplinStep[] = [
  { id: 1, title: 'Laporan sekolah', status: 'completed' },
  { id: 2, title: 'Verifikasi awal', status: 'completed' },
  { id: 3, title: 'Pemeriksaan & rekomendasi', subtitle: 'Di luar sistem', status: 'completed' },
  { id: 4, title: 'Keputusan pimpinan', subtitle: 'Anda', status: 'active' },
  { id: 5, title: 'Tindak lanjut & selesai', status: 'pending' }
];

export function TetapkanKeputusanView() {
  const router = useRouter();
  const [keputusan, setKeputusan] = useState<KeputusanPimpinan>('Setujui rekomendasi');
  const [tingkatBaru, setTingkatBaru] = useState<TingkatHukuman>('Sedang');
  const [jenisBaru, setJenisBaru] = useState(HUKUMAN_BY_TINGKAT.Sedang[0]);
  const [catatan, setCatatan] = useState(
    'Setuju. Agar keputusan disampaikan langsung kepada pegawai disertai pembinaan oleh Kepala Sekolah.'
  );
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const handleTingkatBaruChange = (nextTingkat: TingkatHukuman) => {
    setTingkatBaru(nextTingkat);
    setJenisBaru(HUKUMAN_BY_TINGKAT[nextTingkat][0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (keputusan === 'Kembalikan untuk telaah') {
      toast.info('Rekomendasi dikembalikan ke staf Sudin untuk telaah ulang');
      router.push('/dashboard/sikap-disiplin/rekomendasi');
      return;
    }
    toast.success('Keputusan hukuman disiplin berhasil ditetapkan');
    router.push('/dashboard/sikap-disiplin/tindak-lanjut');
  };

  return (
    <div className='w-full max-w-[1360px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6'>
      <div>
        <Link
          href='/dashboard/sikap-disiplin'
          className='inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#005060] hover:text-[#003d4a] transition-colors'
        >
          <Icons.arrowLeft className='w-4 h-4' />
          <span>Kembali ke keputusan menunggu</span>
        </Link>
      </div>

      <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-3'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'>
              Tetapkan keputusan hukuman
            </h1>
            <KasusStatusBadge status='Menunggu Keputusan' />
          </div>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            DSP-2026-0007 · Andi Saputra, S.Pd.
          </p>
        </div>
        <AksesTerbatasBadge />
      </div>

      <MobileDisiplinProgress currentStep={4} label='Keputusan pimpinan' />

      <form onSubmit={handleSubmit} className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
        {/* Left Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Card 1: Rekomendasi dari admin Sudin */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-2'>
              <h2 className='text-base font-bold text-slate-900'>Rekomendasi dari admin Sudin</h2>
              <span className='text-xs text-slate-400'>Diajukan Bimo Rajendra · 5 Nov 2026</span>
            </div>

            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1'>
              <div>
                <p className='text-xs text-slate-500'>Tingkat hukuman</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>Sedang</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Jenis hukuman</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  Pemotongan tunjangan kinerja 25% selama 6 bulan
                </p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Dugaan terbukti</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  Tidak hadir tanpa keterangan 10 hari kerja (2026)
                </p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Dasar</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>
                  PP 94/2021 tentang Disiplin PNS — ketentuan kehadiran
                </p>
              </div>
            </div>

            <div className='bg-[#f4f7f8] rounded-xl p-4 border border-slate-200/50 space-y-1'>
              <p className='text-xs font-semibold text-slate-500'>Justifikasi</p>
              <p className='text-xs sm:text-sm text-slate-700 leading-relaxed'>
                Akumulasi 10 hari kerja tanpa keterangan dalam satu tahun berada pada rentang
                hukuman disiplin sedang. Pertimbangan meringankan: pegawai bersikap kooperatif dan
                mengakui ketidakhadiran saat pemeriksaan.
              </p>
            </div>
          </div>

          {/* Card 2: Dokumen pendukung */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-3'>
            <h2 className='text-base font-bold text-slate-900 mb-1'>Dokumen pendukung</h2>

            <DokumenRow
              title='BAP bertanda tangan'
              subtitle='BAP-DSP-2026-0007.pdf · 29 Okt 2026'
              onPreview={() =>
                setPreviewDoc({
                  title: 'BAP bertanda tangan',
                  fileName: 'BAP-DSP-2026-0007.pdf',
                  meta: '2 MB · 29 Okt 2026',
                  pages: 5
                })
              }
            />

            <DokumenRow
              title='Rekap presensi bertanda tangan Kepala Sekolah'
              subtitle='rekap-presensi-2026-ttd.pdf'
              onPreview={() =>
                setPreviewDoc({
                  title: 'Rekap presensi bertanda tangan Kepala Sekolah',
                  fileName: 'rekap-presensi-2026-ttd.pdf',
                  meta: '1,4 MB · disahkan Kepala Sekolah',
                  pages: 4
                })
              }
            />

            <DokumenRow
              title='Bukti tambahan dari pegawai'
              subtitle='surat-keterangan-dokter-mar2026.pdf'
              onPreview={() =>
                setPreviewDoc({
                  title: 'Bukti tambahan dari pegawai',
                  fileName: 'surat-keterangan-dokter-mar2026.pdf',
                  meta: '420 KB · 1 halaman',
                  pages: 1
                })
              }
            />

            <DokumenRow
              title='Tanggapan tertulis pegawai'
              subtitle='tanggapan-pegawai.pdf · 2 Nov 2026'
              onPreview={() =>
                setPreviewDoc({
                  title: 'Tanggapan tertulis pegawai',
                  fileName: 'tanggapan-pegawai.pdf',
                  meta: '2 Nov 2026 · 2 halaman',
                  pages: 2
                })
              }
            />
          </div>

          {/* Card 3: Keputusan pimpinan */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5'>
            <h2 className='text-base font-bold text-slate-900'>Keputusan pimpinan</h2>

            <div>
              <p className='text-xs font-semibold text-slate-700 mb-2'>Keputusan</p>
              <RadioPillGroup
                options={
                  [
                    'Setujui rekomendasi',
                    'Ubah tingkat hukuman',
                    'Kembalikan untuk telaah'
                  ] as const
                }
                value={keputusan}
                onChange={setKeputusan}
              />
            </div>

            {keputusan === 'Ubah tingkat hukuman' && (
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f4f7f8] p-4 rounded-xl border border-slate-200/60'>
                <div>
                  <label
                    htmlFor='tingkat-hukuman-baru'
                    className='block text-xs font-semibold text-slate-700 mb-1.5'
                  >
                    Tingkat hukuman baru
                  </label>
                  <select
                    id='tingkat-hukuman-baru'
                    value={tingkatBaru}
                    onChange={(e) => handleTingkatBaruChange(e.target.value as TingkatHukuman)}
                    className='w-full px-3 py-2 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                  >
                    <option value='Ringan'>Ringan</option>
                    <option value='Sedang'>Sedang</option>
                    <option value='Berat'>Berat</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor='jenis-hukuman-baru'
                    className='block text-xs font-semibold text-slate-700 mb-1.5'
                  >
                    Jenis hukuman baru
                  </label>
                  <select
                    id='jenis-hukuman-baru'
                    value={jenisBaru}
                    onChange={(e) => setJenisBaru(e.target.value)}
                    className='w-full px-3 py-2 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                  >
                    {HUKUMAN_BY_TINGKAT[tingkatBaru].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor='catatan-pimpinan'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Catatan pimpinan
              </label>
              <textarea
                id='catatan-pimpinan'
                rows={3}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060] leading-relaxed'
              />
            </div>

            <div className='flex justify-end'>
              <button
                type='submit'
                className='inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs'
              >
                <Icons.check className='w-4 h-4' />
                <span>Tetapkan keputusan</span>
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
                <p className='text-xs text-slate-500'>Riwayat hukuman</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>Tidak ada</p>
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
