'use client';

// C1 Ajukan Cuti (operator_sekolah). Mobile acuan: M2.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Badge } from '@/components/teralur/status-badge';
import {
  DetailLayout,
  EmptyState,
  Field,
  FilePicker,
  FileRow,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  TrButton,
  TrCheckbox,
  TrSelect,
  TrTextarea,
  controlCls,
  formatSize
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { nip as fmtNip } from '@/lib/format';
import { hariLiburQuery, hitungHariKerja } from '@/lib/hari-kerja';
import { cn } from '@/lib/utils';
import { cariPendidikQuery, cutiKeys, sisaTahunanQuery } from '../api/queries';
import { ajukanCuti } from '../api/service';
import type { JenisCuti, Pendidik } from '../api/types';
import { JENIS_CUTI } from '../utils';
import { DateInput, LihatButton, SlotSuratDokter, cekBerkas, pesanGalat } from './shared';

type Errors = Partial<
  Record<'pendidik' | 'mulai' | 'selesai' | 'alasan' | 'berkas' | 'dokter' | 'kepsek', string>
>;

const TAHUN_INI = new Date().getFullYear();

function useDebounced<T>(v: T, ms = 400) {
  const [d, setD] = React.useState(v);
  React.useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

export function AjukanCuti() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me, isLoading: meLoading } = useMe();

  const [q, setQ] = React.useState('');
  const qD = useDebounced(q.replace(/\s/g, '').length >= 3 ? q.trim() : '');
  const [dipilih, setPendidik] = React.useState<Pendidik | null>(null);
  const [jenis, setJenis] = React.useState<JenisCuti>('tahunan');
  const [mulai, setMulai] = React.useState('');
  const [selesai, setSelesai] = React.useState('');
  const [alasan, setAlasan] = React.useState('');
  const [berkas, setBerkas] = React.useState<File | null>(null);
  const [dokter, setDokter] = React.useState<File | null>(null);
  const [kepsek, setKepsek] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({});

  // Cari dengan NIP tanpa spasi; nama dikirim apa adanya.
  const term = /^[\d\s]+$/.test(qD) ? qD.replace(/\s/g, '') : qD;
  const cari = useQuery({
    ...cariPendidikQuery(term),
    enabled: !dipilih && term.length >= 3
  });
  const hasil = cari.data?.data ?? [];
  // NIP lengkap yang cocok persis langsung terpilih.
  const pendidik = dipilih ?? hasil.find((p) => p.nip && p.nip === term) ?? null;

  const tahun = mulai ? Number(mulai.slice(0, 4)) : TAHUN_INI;
  const sisa = useQuery(sisaTahunanQuery(pendidik?.id ?? '', tahun));
  const libur = useQuery(hariLiburQuery());
  const hariKerja = hitungHariKerja(mulai, selesai, libur.data);

  const mut = useMutation({
    mutationFn: ajukanCuti,
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: cutiKeys.all });
      toast.success('Pengajuan cuti terkirim', {
        description: `${c.nomor} · ${c.pendidik?.nama ?? pendidik?.nama ?? ''} diteruskan ke Sudin.`
      });
      router.push(`/dashboard/cuti/${c.id}/terkirim`);
    },
    onError: (e) => toast.error('Gagal mengirim pengajuan', { description: pesanGalat(e) })
  });

  if (meLoading) return null;
  if (me && me.role !== 'operator_sekolah')
    return (
      <Panel>
        <EmptyState
          icon={<Lu.Lock className='size-5' />}
          title='Tidak punya akses'
          description='Pengajuan cuti diisi oleh Operator Sekolah.'
        />
      </Panel>
    );

  const submit = () => {
    const e: Errors = {};
    if (!pendidik) e.pendidik = 'Pilih guru dengan NIP atau nama.';
    if (!mulai) e.mulai = 'Tanggal mulai wajib diisi.';
    if (!selesai) e.selesai = 'Tanggal selesai wajib diisi.';
    else if (mulai && selesai < mulai)
      e.selesai = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
    else if (mulai && hariKerja === 0) e.selesai = 'Rentang tanggal tidak mencakup hari kerja.';
    if (!e.selesai && jenis === 'tahunan' && libur.data && sisa.data && hariKerja > sisa.data.sisa)
      e.selesai = `Sisa cuti tahunan hanya ${sisa.data.sisa} hari kerja.`;
    if (!alasan.trim()) e.alasan = 'Alasan cuti wajib diisi.';
    else if (alasan.length > 1000) e.alasan = 'Alasan maksimal 1.000 karakter.';
    const eb = cekBerkas(berkas, 'Unggah surat permohonan bertanda tangan Kepala Sekolah.');
    if (eb) e.berkas = eb;
    const ed = jenis === 'sakit' && dokter ? cekBerkas(dokter) : undefined;
    if (ed) e.dokter = ed;
    if (!kepsek)
      e.kepsek = 'Centang setelah permohonan disetujui dan ditandatangani Kepala Sekolah.';
    setErrors(e);
    if (Object.keys(e).length > 0 || !pendidik || !berkas) return;
    mut.mutate({
      pendidik_id: pendidik.id,
      jenis,
      tanggal_mulai: mulai,
      tanggal_selesai: selesai,
      alasan: alasan.trim(),
      disetujui_kepsek: true,
      berkas,
      surat_dokter: (jenis === 'sakit' && dokter) || undefined
    });
  };

  const tidakDitemukan =
    !pendidik && term.length >= 3 && !cari.isFetching && cari.isSuccess && hasil.length === 0;

  return (
    <>
      <PageTitle
        back={{ href: '/dashboard/cuti', label: 'Kembali ke daftar cuti' }}
        title='Ajukan cuti guru'
        description='Isi setelah permohonan guru disetujui Kepala Sekolah.'
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Data guru</PanelTitle>
              <Field
                label='NIP guru'
                required
                error={
                  errors.pendidik ??
                  (tidakDitemukan
                    ? 'NIP tidak ditemukan di data induk. Periksa 18 digit NIP.'
                    : undefined)
                }
              >
                <div className='relative w-full'>
                  <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
                  <input
                    value={dipilih ? fmtNip(dipilih.nip) || dipilih.nama : q}
                    onChange={(e) => {
                      setPendidik(null);
                      setQ(e.target.value);
                      setErrors((x) => ({ ...x, pendidik: undefined }));
                    }}
                    placeholder='Ketik NIP atau nama guru'
                    className={cn(controlCls(!!errors.pendidik || tidakDitemukan), 'pl-10')}
                  />
                  {cari.isFetching && (
                    <Lu.LoaderCircle className='text-ink-3 absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin' />
                  )}
                </div>
              </Field>

              {!pendidik && hasil.length > 0 && (
                <ul className='border-line flex flex-col overflow-hidden rounded-[12px] border'>
                  {hasil.map((p) => (
                    <li key={p.id} className='border-line border-t first:border-t-0'>
                      <button
                        type='button'
                        onClick={() => setPendidik(p)}
                        className='hover:bg-sunken flex w-full cursor-pointer flex-col items-start gap-0.5 px-4 py-2.5 text-left'
                      >
                        <span className='text-ink text-sm font-medium'>{p.nama}</span>
                        <span className='text-ink-2 text-xs'>
                          {fmtNip(p.nip) || 'Tanpa NIP'} · {p.jabatan || p.status_kepegawaian}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {pendidik && (
                <div className='bg-sunken flex flex-col gap-4 rounded-[12px] px-[18px] py-4'>
                  <div className='flex flex-wrap items-start gap-3'>
                    <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
                      <p className='text-ink text-sm font-medium'>{pendidik.nama}</p>
                      <p className='text-ink-2 text-xs'>
                        {[pendidik.jabatan, pendidik.jabatan_dapodik].filter(Boolean).join(' ')}
                        {pendidik.sekolah?.nama ? ` · ${pendidik.sekolah.nama}` : ''}
                      </p>
                    </div>
                    <Badge tone='selesai'>Data ditemukan</Badge>
                  </div>
                  <dl className='grid grid-cols-2 gap-4 sm:grid-cols-[180px_180px_1fr]'>
                    <div className='flex flex-col gap-1 leading-[1.4]'>
                      <dt className='text-ink-2 text-xs'>Pangkat/gol.</dt>
                      <dd className='text-ink text-sm font-medium'>
                        {[pendidik.pangkat, pendidik.golongan].filter(Boolean).join(', ') || '—'}
                      </dd>
                    </div>
                    <div className='flex flex-col gap-1 leading-[1.4]'>
                      <dt className='text-ink-2 text-xs'>Status</dt>
                      <dd className='text-ink text-sm font-medium'>
                        {pendidik.status_kepegawaian.replace('_', ' ')}
                      </dd>
                    </div>
                    <div className='flex flex-col gap-1 leading-[1.4]'>
                      <dt className='text-ink-2 text-xs'>Sisa cuti tahunan {tahun}</dt>
                      <dd className='text-ink text-sm font-medium'>
                        {sisa.isLoading ? '…' : sisa.data ? `${sisa.data.sisa} hari kerja` : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Rincian cuti</PanelTitle>
              <Field label='Jenis cuti' required>
                <TrSelect value={jenis} onChange={(e) => setJenis(e.target.value as JenisCuti)}>
                  {JENIS_CUTI.map((j) => (
                    <option key={j.value} value={j.value}>
                      {j.label}
                    </option>
                  ))}
                </TrSelect>
              </Field>
              <div className='flex w-full flex-col gap-4 sm:flex-row sm:items-start'>
                <Field label='Tanggal mulai' required error={errors.mulai}>
                  <DateInput
                    value={mulai}
                    invalid={!!errors.mulai}
                    onChange={(v) => {
                      setMulai(v);
                      setErrors((x) => ({ ...x, mulai: undefined }));
                    }}
                  />
                </Field>
                <Field label='Tanggal selesai' required error={errors.selesai}>
                  <DateInput
                    value={selesai}
                    min={mulai || undefined}
                    invalid={!!errors.selesai}
                    onChange={(v) => {
                      setSelesai(v);
                      setErrors((x) => ({ ...x, selesai: undefined }));
                    }}
                  />
                </Field>
                <div className='bg-selected text-action shrink-0 self-start rounded-[10px] px-3.5 py-3 text-sm leading-[1.4] font-semibold whitespace-nowrap sm:mt-[29px]'>
                  {hariKerja} hari kerja
                </div>
              </div>
              <Field label='Alasan cuti' required error={errors.alasan}>
                <TrTextarea
                  rows={3}
                  value={alasan}
                  invalid={!!errors.alasan}
                  placeholder='Tulis alasan singkat'
                  maxLength={1000}
                  onChange={(e) => {
                    setAlasan(e.target.value);
                    setErrors((x) => ({ ...x, alasan: undefined }));
                  }}
                />
              </Field>
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Berkas pendukung</PanelTitle>
              <Field error={errors.berkas}>
                {berkas ? (
                  <FileRow
                    className='px-5 py-4'
                    tone={errors.berkas ? 'error' : 'default'}
                    name='Surat permohonan bertanda tangan Kepala Sekolah'
                    meta={`${berkas.name} · ${formatSize(berkas.size)}`}
                    action={
                      <div className='flex items-center gap-1'>
                        <LihatButton file={berkas} nama='surat permohonan' />
                        <button
                          type='button'
                          aria-label='Hapus berkas surat permohonan'
                          onClick={() => setBerkas(null)}
                          className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
                        >
                          <Lu.X className='size-4' />
                        </button>
                      </div>
                    }
                  />
                ) : (
                  <FilePicker
                    file={null}
                    invalid={!!errors.berkas}
                    label='Surat permohonan bertanda tangan Kepala Sekolah'
                    onChange={(f) => {
                      setBerkas(f);
                      setErrors((x) => ({ ...x, berkas: cekBerkas(f) }));
                    }}
                  />
                )}
              </Field>
              {jenis === 'sakit' && (
                <SlotSuratDokter
                  file={dokter}
                  error={errors.dokter}
                  onChange={(f) => {
                    setDokter(f);
                    setErrors((x) => ({ ...x, dokter: f ? cekBerkas(f) : undefined }));
                  }}
                />
              )}
              <div className='border-line flex flex-col gap-1.5 border-t pt-4'>
                <TrCheckbox
                  checked={kepsek}
                  onChange={(v) => {
                    setKepsek(v);
                    setErrors((x) => ({ ...x, kepsek: undefined }));
                  }}
                  label={
                    <span className='text-ink font-medium'>
                      Permohonan sudah disetujui dan ditandatangani Kepala Sekolah
                    </span>
                  }
                />
                {errors.kepsek && <p className='text-st-ditolak-fg text-xs'>{errors.kepsek}</p>}
              </div>
              <div className='flex flex-wrap items-center justify-end gap-3'>
                <TrButton
                  variant='secondary'
                  disabled={mut.isPending}
                  onClick={() => router.push('/dashboard/cuti')}
                >
                  Batal
                </TrButton>
                <TrButton
                  loading={mut.isPending}
                  loadingText='Mengirim…'
                  onClick={submit}
                  icon={<Lu.Send className='size-4' />}
                >
                  Ajukan cuti
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <ProgressPanel
            steps={[
              {
                label: 'Kepala Sekolah setujui permohonan',
                note: 'Di luar sistem',
                state: 'done'
              },
              {
                label: 'Isi form & unggah berkas',
                note: 'Anda',
                state: 'current'
              },
              { label: 'Sudin periksa berkas digital', state: 'todo' },
              {
                label: 'Antar surat fisik + nota dinas',
                note: 'Di luar sistem',
                state: 'todo'
              },
              {
                label: 'Tanda tangan basah & keputusan',
                note: 'Di luar sistem',
                state: 'todo'
              }
            ]}
          />
        }
      />
    </>
  );
}
