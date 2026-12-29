'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { TrPage } from '@/components/teralur/page';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  FileRow,
  InfoGrid,
  PageTitle,
  Panel,
  PanelTitle,
  PersonCell,
  ProgressPanel,
  RowLink,
  SkeletonRows,
  SummaryPanel,
  TrButton,
  TrTable,
  TrTextarea,
  formatSize
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { apiDownload } from '@/lib/api';
import { bulanTahun, tgl, tglJam, tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import { suratDetailQuery, suratKeys, suratListQuery } from '../api/queries';
import {
  batalkanSurat,
  buatDokumen,
  getPratinjau,
  serahkanSurat,
  tetapkanFinal,
  unduhWord
} from '../api/service';
import type { Surat } from '../api/types';
import { SuratForm } from './surat-form';
import { bisaKelolaSurat } from './surat-home';
import { namaGuru, PdfFrame, progresSurat, useObjectUrl } from './shared';

const BACK = { href: '/dashboard/surat', label: 'Kembali ke generator surat' };
const MAKS_PINDAI = 5 * 1024 * 1024;

function useSuratMutation(fn: () => Promise<Surat>, judul: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => {
      qc.setQueryData(suratKeys.detail(r.id), r);
      qc.invalidateQueries({ queryKey: suratKeys.all });
      toast.success(judul, {
        description: `${r.nomor} · ${r.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error(`${judul} gagal`, { description: e.message })
  });
}

const daftarGuru = (s: Surat) =>
  [s.pendidik, ...(s.pendidik_lain ?? [])].map((p) => p?.nama ?? '—').join(', ');

const subjudul = (s: Surat) => [s.nomor, namaGuru(s)].filter(Boolean).join(' · ');

/* ---------------------------------------------------------------- Halaman */

export function SuratDetailView({ id }: { id: string }) {
  const sp = useSearchParams();
  const q = useQuery(suratDetailQuery(id));
  const s = q.data;

  if (q.isError)
    return (
      <TrPage crumb='Surat & Arsip / Generator surat'>
        <PageTitle back={BACK} title='Surat' />
        <ErrorState
          title='Surat tidak dapat dimuat'
          message={q.error.message}
          onRetry={() => q.refetch()}
        />
      </TrPage>
    );
  if (!s)
    return (
      <TrPage crumb='Surat & Arsip / Generator surat'>
        <Panel>
          <SkeletonRows columns={3} />
        </Panel>
      </TrPage>
    );

  if (s.status === 'draf' && sp.get('langkah') === 'isi')
    return (
      <TrPage crumb={`Surat & Arsip / Generator surat / ${s.jenis_label}`}>
        <SuratForm key={s.updated_at} jenis={s.jenis} jenisLabel={s.jenis_label} surat={s} />
      </TrPage>
    );
  if (s.status === 'draf')
    return (
      <TrPage crumb='Surat & Arsip / Generator surat / Pratinjau'>
        <Pratinjau s={s} />
      </TrPage>
    );
  return (
    <TrPage crumb={`Surat & Arsip / ${s.nomor}`}>
      {s.status === 'menunggu_ttd' && <MenungguTtd s={s} />}
      {s.status === 'final' && <SuratFinal s={s} />}
      {s.status === 'dibatalkan' && <SuratBatal s={s} />}
    </TrPage>
  );
}

/* ---------------------------------------------------------------- Batal */

function BatalButton({ s }: { s: Surat }) {
  const [open, setOpen] = React.useState(false);
  const [alasan, setAlasan] = React.useState('');
  const [err, setErr] = React.useState('');
  const m = useSuratMutation(() => batalkanSurat(s.id, alasan.trim()), 'Surat dibatalkan');
  return (
    <>
      <TrButton
        variant='secondary'
        icon={<Lu.X className='size-4' />}
        onClick={() => setOpen(true)}
      >
        Batalkan surat
      </TrButton>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title='Batalkan surat ini?'
        items={[
          { label: 'Nomor surat', value: s.nomor || '—' },
          { label: 'Jenis surat', value: s.jenis_label },
          { label: 'Guru', value: daftarGuru(s) }
        ]}
        consequence='Surat yang dibatalkan tidak dapat dilanjutkan dan nomornya tidak dipakai ulang.'
        confirmLabel='Ya, batalkan surat'
        loadingText='Membatalkan…'
        danger
        loading={m.isPending}
        onConfirm={() => {
          if (!alasan.trim()) return setErr('Alasan pembatalan wajib diisi.');
          m.mutate(undefined, {
            onSuccess: () => setOpen(false)
          });
        }}
      >
        <Field label='Alasan pembatalan' required error={err}>
          <TrTextarea
            value={alasan}
            onChange={(e) => {
              setAlasan(e.target.value);
              setErr('');
            }}
            rows={3}
            maxLength={1000}
            invalid={!!err}
          />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/* ---------------------------------------------------------------- S3 Pratinjau */

/** Word untuk disunting; dokumen resmi tetap PDF yang ditandatangani. */
function UnduhWord({ s }: { s: Surat }) {
  const m = useMutation({
    mutationFn: () => unduhWord(s),
    onError: (e) => toast.error('Gagal mengunduh', { description: e.message })
  });
  return (
    <TrButton
      variant='secondary'
      icon={<Lu.Download className='size-4' />}
      loading={m.isPending}
      loadingText='Mengunduh…'
      onClick={() => m.mutate()}
    >
      Unduh Word
    </TrButton>
  );
}

function Pratinjau({ s }: { s: Surat }) {
  const router = useRouter();
  const { data: me } = useMe();
  const kelola = bisaKelolaSurat(me?.role);
  const pdf = useQuery({
    queryKey: suratKeys.pratinjau(s.id, s.updated_at),
    queryFn: () => getPratinjau(s.id),
    staleTime: Infinity
  });
  const url = useObjectUrl(pdf.data);
  const buat = useSuratMutation(() => buatDokumen(s.id), 'Dokumen surat dibuat');

  return (
    <>
      <PageTitle
        back={{
          href: `/dashboard/surat/${s.id}?langkah=isi`,
          label: 'Kembali ke isian'
        }}
        title='Pratinjau surat'
        badge={<StatusBadge modul='surat' status={s.status} />}
        description={[s.jenis_label, namaGuru(s)].filter(Boolean).join(' · ')}
        action={kelola && <BatalButton s={s} />}
      />
      <DetailLayout
        main={
          <Panel className='flex flex-col gap-4 p-5'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <h2 className='text-ink text-sm leading-[1.4] font-semibold'>{s.jenis_label}.pdf</h2>
              <UnduhWord s={s} />
            </div>
            <PdfFrame
              url={url}
              title={`Pratinjau ${s.jenis_label}`}
              loading={pdf.isLoading}
              error={
                <ErrorState
                  title='Pratinjau gagal dimuat'
                  message={pdf.error?.message}
                  onRetry={() => pdf.refetch()}
                />
              }
            />
            {kelola && (
              <div className='flex flex-wrap items-center justify-end gap-3'>
                <p className='text-ink-2 flex-1 text-[13px] leading-[1.4]'>
                  Setelah disimpan, status surat menjadi Menunggu TTD.
                </p>
                <TrButton
                  variant='secondary'
                  size='lg'
                  className='font-medium'
                  icon={<Lu.ArrowLeft className='size-4' />}
                  onClick={() => router.push(`/dashboard/surat/${s.id}?langkah=isi`)}
                >
                  Ubah isian
                </TrButton>
                <TrButton
                  size='lg'
                  className='font-medium'
                  icon={<Lu.Save className='size-4' />}
                  loading={buat.isPending}
                  loadingText='Membuat dokumen…'
                  onClick={() => buat.mutate()}
                >
                  Simpan &amp; buat dokumen
                </TrButton>
              </div>
            )}
          </Panel>
        }
        aside={<ProgressPanel steps={progresSurat(1)} />}
      />
    </>
  );
}

/* ---------------------------------------------------------------- S4 Menunggu TTD */

function MenungguTtd({ s }: { s: Surat }) {
  const { data: me } = useMe();
  const kelola = bisaKelolaSurat(me?.role);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileErr, setFileErr] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);
  const [drag, setDrag] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const final = useSuratMutation(() => tetapkanFinal(s.id, file!), 'Surat ditetapkan Final');
  const dibuat = s.riwayat?.find((r) => r.ke_status === 'menunggu_ttd')?.created_at ?? s.updated_at;

  const pilih = (f: File | null | undefined) => {
    if (!f) return;
    const pdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
    if (!pdf) return setFileErr('Hasil pindai harus berupa PDF.');
    if (f.size > MAKS_PINDAI)
      return setFileErr(`Ukuran ${formatSize(f.size)} melebihi batas 5 MB.`);
    setFileErr('');
    setFile(f);
  };

  const lihat = () => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    window.open(u, '_blank');
    setTimeout(() => URL.revokeObjectURL(u), 60_000);
  };

  return (
    <>
      <PageTitle
        back={BACK}
        title='Unggah surat bertanda tangan'
        badge={<StatusBadge modul='surat' status={s.status} />}
        description={subjudul(s)}
        action={kelola && <BatalButton s={s} />}
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <Callout tone='neutral' icon={<Lu.Clock3 className='text-ink size-[18px]' />}>
                <p className='text-ink text-sm font-semibold'>
                  Cetak, mintakan tanda tangan basah, lalu unggah hasil pindai
                </p>
                <p>
                  Tanda tangan basah Kepala Sudin dilakukan di luar sistem. Pindai sebagai PDF
                  minimal 200 dpi.
                </p>
              </Callout>
              {s.dokumen && (
                <FileRow
                  name={s.dokumen.nama_asli}
                  meta={`Dibuat ${tgl(dibuat)} · ${formatSize(s.dokumen.ukuran)}`}
                  action={
                    <div className='flex flex-wrap justify-end gap-2'>
                      <UnduhWord s={s} />
                      <TrButton
                        variant='secondary'
                        icon={<Lu.Download className='size-4' />}
                        onClick={() =>
                          apiDownload(s.dokumen!.url, s.dokumen!.nama_asli).catch((e) =>
                            toast.error('Gagal mengunduh', {
                              description: e.message
                            })
                          )
                        }
                      >
                        Unduh PDF untuk dicetak
                      </TrButton>
                    </div>
                  }
                />
              )}
              {kelola && (
                <>
                  <input
                    ref={inputRef}
                    type='file'
                    accept='.pdf,application/pdf'
                    className='hidden'
                    onChange={(e) => {
                      pilih(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  {file ? (
                    <FileRow
                      name='Hasil pindai surat bertanda tangan'
                      meta={`${file.name} · ${formatSize(file.size)}`}
                      action={
                        <div className='flex items-center gap-1'>
                          <TrButton
                            variant='ghost'
                            size='sm'
                            icon={<Lu.Eye className='size-4' />}
                            onClick={lihat}
                          >
                            Lihat
                          </TrButton>
                          <TrButton
                            variant='ghost'
                            size='sm'
                            onClick={() => inputRef.current?.click()}
                          >
                            Ganti
                          </TrButton>
                        </div>
                      }
                    />
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDrag(true);
                      }}
                      onDragLeave={() => setDrag(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDrag(false);
                        pilih(e.dataTransfer.files?.[0]);
                      }}
                      className={cn(
                        'bg-sunken flex w-full items-center gap-3 rounded-[12px] border border-dashed px-4 py-3.5',
                        fileErr ? 'border-st-ditolak-fg' : drag ? 'border-action' : 'border-control'
                      )}
                    >
                      <div className='bg-surface text-ink-2 flex size-9 shrink-0 items-center justify-center rounded-[10px]'>
                        <Lu.Upload className='size-[18px]' />
                      </div>
                      <div className='flex min-w-0 flex-1 flex-col leading-[1.4]'>
                        <span className='text-ink text-sm font-medium'>
                          Hasil pindai surat bertanda tangan
                        </span>
                        <span className='text-ink-2 text-xs'>
                          PDF, maks. 5 MB · seret file atau pilih
                        </span>
                      </div>
                      <TrButton variant='secondary' onClick={() => inputRef.current?.click()}>
                        Pilih file
                      </TrButton>
                    </div>
                  )}
                  {fileErr && (
                    <p className='text-st-ditolak-fg flex items-center gap-1.5 text-xs'>
                      <Lu.CircleAlert className='size-3.5' />
                      {fileErr}
                    </p>
                  )}
                  <div className='flex flex-wrap items-center justify-between gap-3'>
                    <p className='text-ink-2 text-[13px] leading-[1.4]'>
                      {file ? '' : 'Tombol aktif setelah hasil pindai diunggah.'}
                    </p>
                    <TrButton
                      icon={<Lu.Check className='size-4' />}
                      variant={file ? 'primary' : 'secondary'}
                      disabled={!file}
                      onClick={() => setConfirm(true)}
                    >
                      Unggah &amp; tetapkan Final
                    </TrButton>
                  </div>
                </>
              )}
            </Panel>
            <MenungguLain currentId={s.id} />
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Nomor', value: s.nomor },
                { label: 'Perihal', value: s.perihal },
                { label: 'Penanda tangan', value: s.penanda_tangan },
                {
                  label: 'Lokasi arsip',
                  value: `Surat & Arsip › ${bulanTahun(s.tanggal_surat).split(' ').toReversed().join(' › ')}`
                }
              ]}
            />
            <ProgressPanel steps={progresSurat(2)} />
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Tetapkan surat sebagai Final?'
        items={[
          { label: 'Nomor surat', value: s.nomor },
          { label: 'Perihal', value: s.perihal },
          { label: 'Guru', value: daftarGuru(s) },
          {
            label: 'Hasil pindai',
            value: file ? `${file.name} · ${formatSize(file.size)}` : '—'
          }
        ]}
        consequence='Surat terkunci sebagai Final dan diarsipkan. Surat Final tidak dapat diubah atau dibatalkan.'
        confirmLabel='Ya, tetapkan Final'
        loadingText='Mengunggah…'
        loading={final.isPending}
        onConfirm={() => final.mutate(undefined, { onSuccess: () => setConfirm(false) })}
      />
    </>
  );
}

const lainColumns: Column<Surat>[] = [
  {
    key: 'nomor',
    header: 'Nomor surat',
    width: 180,
    cell: (s) => (
      <PersonCell
        name={<span className='font-normal'>{s.nomor}</span>}
        sub={`Dibuat ${tgl(s.created_at)}`}
      />
    )
  },
  {
    key: 'jenis',
    header: 'Jenis surat',
    width: 220,
    cell: (s) => s.jenis_label
  },
  {
    key: 'guru',
    header: 'Guru',
    width: 'flex',
    cell: (s) => <PersonCell name={namaGuru(s)} sub={s.sekolah?.nama} large />
  },
  {
    key: 'aksi',
    header: '',
    width: 80,
    align: 'right',
    cell: (s) => <RowLink href={`/dashboard/surat/${s.id}`}>Buka</RowLink>
  }
];

function MenungguLain({ currentId }: { currentId: string }) {
  const q = useQuery(suratListQuery({ status: 'menunggu_ttd', per_page: 6 }));
  const rows = q.data?.data.filter((s) => s.id !== currentId).slice(0, 5);
  return (
    <div className='flex flex-col gap-3 pt-2'>
      <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>
        Surat lain yang menunggu tanda tangan
      </h2>
      {q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : (
        <TrTable
          columns={lainColumns}
          rows={rows}
          rowKey={(s) => s.id}
          loading={q.isLoading}
          empty={
            <EmptyState
              icon={<Lu.CircleCheck className='size-5' />}
              title='Tidak ada surat lain yang menunggu'
              description='Semua surat lain sudah ditandatangani atau masih draf.'
            />
          }
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- S5 Final */

function SuratFinal({ s }: { s: Surat }) {
  const { data: me } = useMe();
  const kelola = bisaKelolaSurat(me?.role);
  const [cek, setCek] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const serah = useSuratMutation(() => serahkanSurat(s.id), 'Surat ditandai sudah diserahkan');
  const sudah = !!s.diserahkan_at;
  const doc = s.dokumen_ttd ?? s.dokumen;

  return (
    <>
      <PageTitle
        back={BACK}
        title='Serahkan surat final'
        badge={<StatusBadge modul='surat' status={s.status} />}
        description={subjudul(s)}
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col overflow-hidden p-0 md:flex-row'>
              <div className='flex items-center justify-center bg-canvas px-4 py-5 md:w-[322px]'>
                <Image
                  src='/teralur/ilustrasi-surat-arsip.svg'
                  alt=''
                  width={220}
                  height={120}
                  className='h-[120px] w-auto'
                />
              </div>
              <div className='flex flex-1 flex-col gap-2 px-5 py-6'>
                <h2 className='text-ink text-xl leading-[1.3] font-semibold'>
                  Surat ditetapkan Final
                </h2>
                <p className='text-ink-2 text-[13px] leading-[1.5]'>
                  Hasil pindai sudah tersimpan di arsip guru. Surat asli tinggal diserahkan.
                </p>
                <div className='flex flex-wrap items-center gap-2 pt-1'>
                  {doc && (
                    <TrButton
                      variant='secondary'
                      icon={<Lu.Download className='size-4' />}
                      onClick={() =>
                        apiDownload(doc.url, doc.nama_asli).catch((e) =>
                          toast.error('Gagal mengunduh', {
                            description: e.message
                          })
                        )
                      }
                    >
                      Unduh surat final
                    </TrButton>
                  )}
                  {s.pendidik && (
                    <Link
                      href={`/dashboard/arsip?guru=${s.pendidik.id}`}
                      className='text-action hover:bg-selected inline-flex items-center gap-2 rounded-[10px] px-[18px] py-2.5 text-sm font-medium'
                    >
                      <Lu.ExternalLink className='size-4' />
                      Buka arsip guru
                    </Link>
                  )}
                </div>
              </div>
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Detail surat</PanelTitle>
              <InfoGrid
                columns={3}
                items={[
                  { label: 'Nomor surat', value: s.nomor },
                  {
                    label: 'Tanggal surat',
                    value: tglPanjang(s.tanggal_surat)
                  },
                  { label: 'Ditandatangani', value: s.penanda_tangan }
                ]}
              />
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Langkah di luar sistem</PanelTitle>
              <label
                className={cn(
                  'border-line flex items-start gap-3 rounded-[12px] border px-4 py-3.5',
                  kelola && !sudah && 'cursor-pointer'
                )}
              >
                <input
                  type='checkbox'
                  aria-label='Serahkan surat ke guru/sekolah'
                  checked={sudah || cek}
                  disabled={sudah || !kelola}
                  onChange={(e) => setCek(e.target.checked)}
                  className='accent-action mt-0.5 size-[18px] shrink-0'
                />
                <span className='flex flex-col gap-0.5 leading-[1.4]'>
                  <span className='text-ink text-sm font-medium'>
                    Serahkan surat ke guru/sekolah
                  </span>
                  <span className='text-ink-2 text-xs'>
                    {sudah
                      ? `Sudah diserahkan · ${tglJam(s.diserahkan_at)}`
                      : `Serahkan surat asli ke guru atau operator ${s.sekolah?.nama ?? 'sekolah'}.`}
                  </span>
                </span>
              </label>
              {kelola && !sudah && (
                <div className='flex justify-end'>
                  <TrButton
                    icon={<Lu.Check className='size-4' />}
                    disabled={!cek}
                    onClick={() => setConfirm(true)}
                  >
                    Tandai sudah diserahkan
                  </TrButton>
                </div>
              )}
            </Panel>
          </>
        }
        aside={<ProgressPanel steps={progresSurat(sudah ? 5 : 4, true)} />}
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Tandai surat sudah diserahkan?'
        items={[
          { label: 'Nomor surat', value: s.nomor },
          { label: 'Guru', value: daftarGuru(s) },
          { label: 'Sekolah', value: s.sekolah?.nama ?? '—' }
        ]}
        consequence='Penyerahan dicatat di log aktivitas dan tidak dapat dibatalkan.'
        confirmLabel='Ya, tandai diserahkan'
        loading={serah.isPending}
        onConfirm={() => serah.mutate(undefined, { onSuccess: () => setConfirm(false) })}
      />
    </>
  );
}

/* ---------------------------------------------------------------- Dibatalkan */

function SuratBatal({ s }: { s: Surat }) {
  const batal = s.riwayat?.find((r) => r.ke_status === 'dibatalkan');
  return (
    <>
      <PageTitle
        back={BACK}
        title={s.jenis_label}
        badge={<StatusBadge modul='surat' status={s.status} />}
        description={subjudul(s)}
      />
      <DetailLayout
        main={
          <>
            <Callout tone='error' title='Surat dibatalkan'>
              {s.alasan_batal || '—'}
              {batal && ` · ${batal.oleh_nama}, ${tglJam(batal.created_at)}`}
            </Callout>
            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Detail surat</PanelTitle>
              <InfoGrid
                items={[
                  { label: 'Nomor surat', value: s.nomor },
                  {
                    label: 'Tanggal surat',
                    value: tglPanjang(s.tanggal_surat)
                  },
                  { label: 'Perihal', value: s.perihal },
                  { label: 'Guru', value: daftarGuru(s) },
                  { label: 'Keterangan', value: s.keterangan }
                ]}
              />
            </Panel>
          </>
        }
        aside={
          <SummaryPanel
            items={[
              { label: 'Kop', value: s.kop },
              { label: 'Penanda tangan', value: s.penanda_tangan }
            ]}
          />
        }
      />
    </>
  );
}
