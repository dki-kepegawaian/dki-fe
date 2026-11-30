'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/icons';
import { toast } from 'sonner';
import {
  DisiplinStep,
  DokumenPreviewItem,
  DUMMY_PEGAWAI_DISIPLIN,
  JENIS_DUGAAN_OPTIONS,
  PegawaiDisiplin
} from '../types';
import {
  AksesTerbatasBadge,
  DisiplinStepper,
  DokumenPreviewModal,
  DokumenRow,
  MobileDisiplinProgress,
  UploadSlotRow
} from './disiplin-shared';

interface KronologiEntry {
  id: number;
  tanggal: string;
  keterangan: string;
}

const INITIAL_KRONOLOGI: KronologiEntry[] = [
  {
    id: 1,
    tanggal: '13 Mar 2026',
    keterangan: 'Tidak hadir tanpa keterangan 3 hari kerja (13, 16, 17 Mar)'
  },
  {
    id: 2,
    tanggal: '10 Jun 2026',
    keterangan: 'Pembinaan lisan oleh Kepala Sekolah, dicatat di buku pembinaan'
  },
  {
    id: 3,
    tanggal: '7 Okt 2026',
    keterangan: 'Rekap presensi menunjukkan total 12 hari kerja tanpa keterangan'
  }
];

const STEPPER_STEPS: DisiplinStep[] = [
  { id: 1, title: 'Laporan sekolah', subtitle: 'Anda', status: 'active' },
  { id: 2, title: 'Verifikasi awal', status: 'pending' },
  { id: 3, title: 'Pemeriksaan & rekomendasi', subtitle: 'Di luar sistem', status: 'pending' },
  { id: 4, title: 'Keputusan pimpinan', status: 'pending' },
  { id: 5, title: 'Tindak lanjut & selesai', status: 'pending' }
];

export function LaporkanPelanggaranView() {
  const router = useRouter();
  const [nipQuery, setNipQuery] = useState('19880210 201402 1 003');
  const [selectedPegawai, setSelectedPegawai] = useState<PegawaiDisiplin>(
    DUMMY_PEGAWAI_DISIPLIN[0]
  );
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [jenisDugaan, setJenisDugaan] = useState(JENIS_DUGAAN_OPTIONS[0]);
  const [uraian, setUraian] = useState(
    'Berdasarkan rekap presensi sekolah, yang bersangkutan tercatat tidak hadir tanpa keterangan selama 12 hari kerja dalam periode Januari–Oktober 2026. Sekolah telah melakukan pembinaan lisan pada Juni 2026.'
  );
  const [kronologi, setKronologi] = useState<KronologiEntry[]>(INITIAL_KRONOLOGI);
  const [supportingFile, setSupportingFile] = useState<{ name: string; meta: string } | null>(null);
  const [isDeclared, setIsDeclared] = useState(true);
  const [previewDoc, setPreviewDoc] = useState<DokumenPreviewItem | null>(null);

  const matchedPegawai = DUMMY_PEGAWAI_DISIPLIN.filter(
    (p) =>
      p.nip.replace(/\s+/g, '').includes(nipQuery.replace(/\s+/g, '')) ||
      p.nama.toLowerCase().includes(nipQuery.toLowerCase())
  );

  const handleSelectPegawai = (pegawai: PegawaiDisiplin) => {
    setSelectedPegawai(pegawai);
    setNipQuery(pegawai.nip);
    setShowSuggestions(false);
  };

  const handleAddKronologi = () => {
    setKronologi((prev) => [...prev, { id: Date.now(), tanggal: '15 Okt 2026', keterangan: '' }]);
  };

  const handleUpdateKronologi = (id: number, field: 'tanggal' | 'keterangan', value: string) => {
    setKronologi((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const handleRemoveKronologi = (id: number) => {
    if (kronologi.length <= 1) {
      toast.info('Minimal harus ada 1 baris kronologi');
      return;
    }
    setKronologi((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uraian.trim()) {
      toast.error('Mohon lengkapi uraian dugaan pelanggaran');
      return;
    }
    if (!isDeclared) {
      toast.error('Centang pernyataan kebenaran data sebelum mengirim laporan');
      return;
    }
    toast.success('Laporan dugaan pelanggaran berhasil dikirim ke Sudin');
    router.push('/dashboard/sikap-disiplin/status');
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
          <h1 className='text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'>
            Laporkan dugaan pelanggaran
          </h1>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            Isi fakta yang tercatat, bukan kesimpulan.
          </p>
        </div>
        <AksesTerbatasBadge />
      </div>

      <MobileDisiplinProgress currentStep={1} label='Laporan sekolah' />

      <form onSubmit={handleSubmit} className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
        {/* Left Column */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Card 1: Pegawai terlapor */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <h2 className='text-base font-bold text-slate-900'>Pegawai terlapor</h2>

            <div className='relative'>
              <label
                htmlFor='nip-pegawai'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                NIP pegawai <span className='text-rose-500'>*</span>
              </label>
              <div className='relative'>
                <Icons.search className='absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400' />
                <input
                  id='nip-pegawai'
                  type='text'
                  value={nipQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  onChange={(e) => {
                    setNipQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder='Cari NIP atau nama guru...'
                  className='w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                />
              </div>

              {showSuggestions && matchedPegawai.length > 0 && (
                <div className='absolute z-20 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-md divide-y divide-slate-100 overflow-hidden'>
                  {matchedPegawai.map((p) => (
                    <button
                      key={p.nip}
                      type='button'
                      onMouseDown={() => handleSelectPegawai(p)}
                      className='w-full px-4 py-2.5 text-left hover:bg-[#e6f4f6]/60 transition-colors flex items-center justify-between gap-2'
                    >
                      <div>
                        <p className='text-xs sm:text-sm font-bold text-slate-900'>{p.nama}</p>
                        <p className='text-xs text-slate-500'>
                          {p.nip} · {p.jabatan}
                        </p>
                      </div>
                      <span className='text-[11px] font-semibold text-[#005060]'>{p.status}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className='bg-[#f4f7f8] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 border border-slate-200/50'>
              <div>
                <p className='text-xs text-slate-500'>Nama</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>{selectedPegawai.nama}</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Pangkat/golongan</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>{selectedPegawai.pangkat}</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Jabatan</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>{selectedPegawai.jabatan}</p>
              </div>
              <div>
                <p className='text-xs text-slate-500'>Status</p>
                <p className='text-sm font-bold text-slate-900 mt-0.5'>{selectedPegawai.status}</p>
              </div>
            </div>
          </div>

          {/* Card 2: Dugaan pelanggaran */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5'>
            <h2 className='text-base font-bold text-slate-900'>Dugaan pelanggaran</h2>

            <div>
              <label
                htmlFor='jenis-dugaan'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Jenis dugaan pelanggaran <span className='text-rose-500'>*</span>
              </label>
              <select
                id='jenis-dugaan'
                value={jenisDugaan}
                onChange={(e) => setJenisDugaan(e.target.value)}
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
              >
                {JENIS_DUGAAN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor='uraian-dugaan'
                className='block text-xs font-semibold text-slate-700 mb-1.5'
              >
                Uraian <span className='text-rose-500'>*</span>
              </label>
              <textarea
                id='uraian-dugaan'
                rows={3}
                value={uraian}
                onChange={(e) => setUraian(e.target.value)}
                placeholder='Tuliskan fakta kejadian secara objektif...'
                className='w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060] leading-relaxed'
              />
            </div>

            <div className='space-y-3'>
              <p className='block text-xs font-semibold text-slate-700'>
                Kronologi <span className='text-rose-500'>*</span>
              </p>

              <div className='space-y-2.5'>
                {kronologi.map((row) => (
                  <div key={row.id} className='flex flex-col sm:flex-row sm:items-center gap-2.5'>
                    <div className='relative sm:w-44 shrink-0'>
                      <Icons.calendar className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400' />
                      <input
                        type='text'
                        value={row.tanggal}
                        onChange={(e) => handleUpdateKronologi(row.id, 'tanggal', e.target.value)}
                        placeholder='Tgl bln thn'
                        className='w-full pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                      />
                    </div>
                    <input
                      type='text'
                      value={row.keterangan}
                      onChange={(e) => handleUpdateKronologi(row.id, 'keterangan', e.target.value)}
                      placeholder='Uraikan kejadian pada tanggal ini...'
                      className='flex-1 px-3.5 py-2 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#005060]/20 focus:border-[#005060]'
                    />
                    <button
                      type='button'
                      onClick={() => handleRemoveKronologi(row.id)}
                      aria-label='Hapus baris kronologi'
                      className='p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors self-end sm:self-center shrink-0'
                    >
                      <Icons.trash className='w-4 h-4' />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type='button'
                onClick={handleAddKronologi}
                className='inline-flex items-center gap-1.5 text-xs font-semibold text-[#005060] hover:text-[#003d4a] pt-1 transition-colors'
              >
                <Icons.add className='w-4 h-4' />
                <span>Tambah baris kronologi</span>
              </button>
            </div>
          </div>

          {/* Card 3: Bukti awal */}
          <div className='bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4'>
            <h2 className='text-base font-bold text-slate-900'>Bukti awal</h2>

            <DokumenRow
              title='Rekap presensi Januari–Oktober 2026'
              subtitle='rekap-presensi-2026.pdf · 1,2 MB'
              onPreview={() =>
                setPreviewDoc({
                  title: 'Rekap presensi Januari–Oktober 2026',
                  fileName: 'rekap-presensi-2026.pdf',
                  meta: '1,2 MB · 4 halaman',
                  pages: 4
                })
              }
            />

            <UploadSlotRow
              title='Bukti pendukung lain (opsional)'
              subtitle='Notula pembinaan, surat teguran · PDF, maks. 2 MB'
              uploadedFileName={supportingFile?.name}
              uploadedFileMeta={supportingFile?.meta}
              onSelectFile={(name, meta) => setSupportingFile({ name, meta })}
            />

            <div className='pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
              <label className='flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer'>
                <input
                  type='checkbox'
                  checked={isDeclared}
                  onChange={(e) => setIsDeclared(e.target.checked)}
                  className='w-4 h-4 rounded border-slate-300 bg-white accent-[#005060] [color-scheme:light] focus:ring-[#005060]'
                />
                <span>Saya menyatakan laporan ini disusun berdasarkan data yang benar</span>
              </label>

              <button
                type='submit'
                className='inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs shrink-0'
              >
                <Icons.send className='w-4 h-4' />
                <span>Kirim laporan</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className='lg:col-span-4 space-y-6'>
          <DisiplinStepper
            steps={STEPPER_STEPS}
            footerNote='Jika laporan kurang lengkap, Sudin meminta kelengkapan.'
          />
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
