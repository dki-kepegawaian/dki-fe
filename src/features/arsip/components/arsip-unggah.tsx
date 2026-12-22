'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import {
  Callout,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  FileRow,
  PageTitle,
  Panel,
  PanelTitle,
  PersonCell,
  ProgressPanel,
  RowLink,
  SkeletonRows,
  SummaryPanel,
  TableFooter,
  TrButton,
  TrCheckbox,
  TrInput,
  TrSelect,
  TrTextarea,
  formatSize
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { nip, tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  arsipKeys,
  arsipListQuery,
  cariGuruQuery,
  guruQuery,
  ringkasanQuery
} from '../api/queries';
import { unggahArsip, versiBaru } from '../api/service';
import type { ArsipKategori, Guru } from '../api/types';
import { KATEGORI, cekBerkas, kategoriLabel } from './shared';

const SARAN_JENIS: Record<ArsipKategori, string[]> = {
  sk: [
    'SK Pengangkatan CPNS',
    'SK Pengangkatan PNS',
    'SK Kenaikan Pangkat',
    'SK Pengangkatan PPPK',
    'SK Pembagian Tugas Mengajar'
  ],
  tunjangan: ['Surat Keterangan Tunjangan Profesi', 'SK Tunjangan Profesi'],
  ijazah: ['Ijazah S1', 'Ijazah S2', 'Transkrip Nilai'],
  kinerja: ['Penilaian Kinerja', 'SKP'],
  surat: ['Surat Keterangan Aktif Mengajar', 'Surat Tugas'],
  lainnya: []
};

/** /dashboard/arsip/baru?guru=<id>[&arsip=<id>] — R3 Arsipkan Dokumen. */
export function ArsipUnggahView() {
  const sp = useSearchParams();
  const guruId = sp.get('guru') ?? '';
  const guru = useQuery(guruQuery(guruId));

  if (!guruId)
    return (
      <TrPage crumb='Surat & Arsip / Arsipkan dokumen'>
        <PageTitle
          back={{ href: '/dashboard/arsip', label: 'Kembali ke arsip' }}
          title='Arsipkan dokumen'
        />
        <PilihGuru />
      </TrPage>
    );
  if (guru.isError)
    return (
      <TrPage crumb='Surat & Arsip / Arsipkan dokumen'>
        <ErrorState message={guru.error.message} onRetry={() => guru.refetch()} />
      </TrPage>
    );
  if (!guru.data)
    return (
      <TrPage crumb='Surat & Arsip / Arsipkan dokumen'>
        <Panel>
          <SkeletonRows columns={3} />
        </Panel>
      </TrPage>
    );
  return (
    <TrPage crumb={`Surat & Arsip / ${guru.data.nama} / Arsipkan dokumen`}>
      <ArsipUnggahForm g={guru.data} arsipAwal={sp.get('arsip') ?? ''} />
    </TrPage>
  );
}

/** Pilih pemilik dokumen; operator hanya melihat guru sekolahnya. */
function PilihGuru() {
  const { data: me } = useMe();
  const [cari, setCari] = React.useState('');
  const [q, setQ] = React.useState('');
  React.useEffect(() => {
    const t = setTimeout(() => setQ(cari.trim()), 350);
    return () => clearTimeout(t);
  }, [cari]);
  const hasil = useQuery(cariGuruQuery(q, me?.sekolah_id ?? ''));
  const rows = hasil.data?.data ?? [];
  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle>Pilih guru</PanelTitle>
      <Field label='Cari guru'>
        <TrInput
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder='NIP atau nama guru'
        />
      </Field>
      {hasil.isError ? (
        <ErrorState message={hasil.error.message} onRetry={() => hasil.refetch()} />
      ) : hasil.isLoading ? (
        <SkeletonRows columns={2} rows={3} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Lu.UserSearch className='size-5' />}
          title={hasil.data ? 'Guru tidak ditemukan' : 'Pilih guru terlebih dahulu'}
          description={
            hasil.data
              ? 'Periksa ejaan nama atau NIP, lalu cari lagi.'
              : 'Ketik nama atau NIP pemilik dokumen.'
          }
        />
      ) : (
        <>
          <ul className='border-line flex flex-col rounded-[12px] border'>
            {rows.map((g) => (
              <li
                key={g.id}
                className='border-line flex items-center gap-3 border-t px-4 py-3 first:border-t-0'
              >
                <PersonCell
                  name={g.nama}
                  sub={[nip(g.nip), g.sekolah?.nama].filter(Boolean).join(' · ')}
                  large
                />
                <div className='flex-1' />
                <RowLink href={`/dashboard/arsip/baru?guru=${g.id}`}>Pilih</RowLink>
              </li>
            ))}
          </ul>
          <TableFooter>
            Menampilkan {rows.length} dari {hasil.data?.pagination.total} guru
          </TableFooter>
        </>
      )}
    </Panel>
  );
}

function BerkasSlot({
  label,
  file,
  error,
  onPick,
  optional
}: {
  label: string;
  file: File | null;
  error?: string;
  onPick: (f: File | null) => void;
  optional?: boolean;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const lihat = () => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    window.open(u, '_blank');
    setTimeout(() => URL.revokeObjectURL(u), 60_000);
  };
  const input = (
    <input
      ref={ref}
      type='file'
      accept='.pdf,.jpg,.jpeg,application/pdf,image/jpeg'
      className='hidden'
      onChange={(e) => {
        onPick(e.target.files?.[0] ?? null);
        e.target.value = '';
      }}
    />
  );
  if (!file)
    return (
      <>
        {input}
        <button
          type='button'
          onClick={() => ref.current?.click()}
          className='border-control hover:bg-sunken flex w-full cursor-pointer items-center gap-3 rounded-[12px] border border-dashed px-4 py-3.5 text-left'
        >
          <span className='bg-selected text-action flex size-9 shrink-0 items-center justify-center rounded-[10px]'>
            <Lu.Upload className='size-[18px]' />
          </span>
          <span className='flex flex-col leading-[1.4]'>
            <span className='text-ink text-sm font-medium'>{label}</span>
            <span className='text-ink-3 text-xs'>
              {optional ? 'Opsional · pilih file' : 'Pilih file'}
            </span>
          </span>
        </button>
      </>
    );
  return (
    <>
      {input}
      <FileRow
        name={label}
        meta={
          error ? (
            <span className='text-st-ditolak-fg'>
              {file.name} · {error}
            </span>
          ) : (
            `${file.name} · ${formatSize(file.size)}`
          )
        }
        tone={error ? 'error' : 'default'}
        className={cn(error && 'bg-st-ditolak-bg')}
        action={
          error ? (
            <TrButton
              variant='secondary'
              icon={<Lu.Upload className='size-4' />}
              onClick={() => ref.current?.click()}
            >
              Unggah ulang
            </TrButton>
          ) : (
            <div className='flex items-center gap-1'>
              <TrButton
                variant='ghost'
                size='sm'
                icon={<Lu.Eye className='size-4' />}
                onClick={lihat}
              >
                Lihat
              </TrButton>
              <TrButton variant='ghost' size='sm' onClick={() => ref.current?.click()}>
                Ganti
              </TrButton>
              <button
                type='button'
                aria-label='Hapus berkas'
                onClick={() => onPick(null)}
                className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
              >
                <Lu.X className='size-4' />
              </button>
            </div>
          )
        }
      />
    </>
  );
}

const pesanBerkas = (f: File | null) => {
  if (!f) return '';
  const e = cekBerkas(f);
  return e === 'melebihi' ? `Ukuran ${formatSize(f.size)} melebihi batas 5 MB` : e;
};

function ArsipUnggahForm({ g, arsipAwal }: { g: Guru; arsipAwal: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const operator = me?.role === 'operator_sekolah';
  const ringkas = useQuery(ringkasanQuery(g.id));
  const daftar = useQuery(arsipListQuery({ pendidik_id: g.id, per_page: 1000 }));
  const opsiVersi = (daftar.data?.data ?? []).filter((a) => !(operator && a.sumber_modul));

  const [berkas, setBerkas] = React.useState<File | null>(null);
  const [lampiran, setLampiran] = React.useState<File | null>(null);
  const [kategori, setKategori] = React.useState<ArsipKategori | ''>('');
  const [jenis, setJenis] = React.useState('');
  const [nomor, setNomor] = React.useState('');
  const [tanggal, setTanggal] = React.useState('');
  const [keterangan, setKeterangan] = React.useState('');
  const [versiMode, setVersiMode] = React.useState(!!arsipAwal);
  const [arsipId, setArsipId] = React.useState(arsipAwal);
  const [err, setErr] = React.useState<Record<string, string>>({});

  const target = opsiVersi.find((a) => a.id === arsipId);
  const errBerkas = pesanBerkas(berkas);
  const errLampiran = pesanBerkas(lampiran);
  const besar = !!berkas && cekBerkas(berkas) === 'melebihi';

  const simpan = useMutation({
    mutationFn: () =>
      versiMode
        ? versiBaru(arsipId, {
            berkas: berkas!,
            lampiran,
            catatan: keterangan.trim() || undefined
          })
        : unggahArsip({
            pendidik_id: g.id,
            kategori: kategori as ArsipKategori,
            jenis_dokumen: jenis.trim(),
            nomor: nomor.trim() || undefined,
            tanggal_dokumen: tanggal || undefined,
            keterangan: keterangan.trim() || undefined,
            berkas: berkas!,
            lampiran
          }),
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: arsipKeys.all });
      qc.setQueryData(arsipKeys.detail(a.id), a);
      toast.success(versiMode ? `Versi ${a.versi_terkini} tersimpan` : 'Dokumen diarsipkan', {
        description: `${a.jenis_dokumen} · ${a.pendidik_nama}`
      });
      router.push(`/dashboard/arsip/${a.id}`);
    },
    onError: (e) => toast.error('Dokumen belum tersimpan', { description: e.message })
  });

  const submit = () => {
    const e: Record<string, string> = {};
    if (!berkas) e.berkas = 'Pilih dokumen utama.';
    if (versiMode && !arsipId) e.arsip = 'Pilih dokumen yang diperbarui.';
    if (!versiMode && !kategori) e.kategori = 'Pilih kategori.';
    if (!versiMode && !jenis.trim()) e.jenis = 'Jenis dokumen wajib diisi.';
    setErr(e);
    if (Object.keys(e).length === 0 && !errBerkas && !errLampiran) simpan.mutate();
  };

  const backHref = operator ? '/dashboard/arsip' : `/dashboard/arsip?guru=${g.id}`;
  const katRingkas = (target?.kategori ?? kategori) || '';
  const valid = !!berkas && !errBerkas && !errLampiran;

  return (
    <>
      <PageTitle
        back={{
          href: backHref,
          label: `Kembali ke arsip ${g.nama.split(',')[0]}`
        }}
        title='Arsipkan dokumen'
        description={[g.nama, g.sekolah?.nama].filter(Boolean).join(' · ')}
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <PanelTitle>File dokumen</PanelTitle>
              <BerkasSlot
                label='Dokumen utama'
                file={berkas}
                error={errBerkas}
                onPick={setBerkas}
              />
              <BerkasSlot
                label='Lampiran (opsional)'
                file={lampiran}
                error={errLampiran}
                onPick={setLampiran}
                optional
              />
              <p className='text-ink-2 text-xs leading-[1.4]'>PDF atau JPG, maks. 5 MB per file.</p>
              {err.berkas && !berkas && (
                <p className='text-st-ditolak-fg flex items-center gap-1.5 text-xs'>
                  <Lu.CircleAlert className='size-3.5' />
                  {err.berkas}
                </p>
              )}
              {(errBerkas || errLampiran) && (
                <Callout tone='error' icon={<Lu.X className='size-[18px]' />}>
                  <p className='text-sm font-semibold'>
                    {besar
                      ? 'Dokumen utama lebih dari 5 MB'
                      : errBerkas
                        ? `Dokumen utama: ${errBerkas}`
                        : `Lampiran: ${errLampiran}`}
                  </p>
                  <p>
                    {besar || errLampiran.includes('MB')
                      ? 'Kompres atau pindai ulang file, lalu unggah ulang.'
                      : 'Unggah ulang dalam format PDF atau JPG.'}
                  </p>
                </Callout>
              )}
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Kategori &amp; metadata</PanelTitle>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <Field label='Kategori' required={!versiMode} error={err.kategori}>
                  <TrSelect
                    value={versiMode ? (target?.kategori ?? '') : kategori}
                    disabled={versiMode}
                    invalid={!!err.kategori}
                    onChange={(e) => setKategori(e.target.value as ArsipKategori)}
                  >
                    <option value=''>Pilih kategori</option>
                    {KATEGORI.map((k) => (
                      <option key={k} value={k}>
                        {kategoriLabel(k)}
                      </option>
                    ))}
                  </TrSelect>
                </Field>
                <Field label='Jenis dokumen' required={!versiMode} error={err.jenis}>
                  <TrInput
                    list='saran-jenis-dokumen'
                    value={versiMode ? (target?.jenis_dokumen ?? '') : jenis}
                    disabled={versiMode}
                    invalid={!!err.jenis}
                    maxLength={150}
                    onChange={(e) => setJenis(e.target.value)}
                  />
                  <datalist id='saran-jenis-dokumen'>
                    {(kategori ? SARAN_JENIS[kategori] : []).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </datalist>
                </Field>
                <Field label='Nomor dokumen'>
                  <TrInput
                    value={versiMode ? (target?.nomor ?? '') : nomor}
                    disabled={versiMode}
                    maxLength={100}
                    onChange={(e) => setNomor(e.target.value)}
                  />
                </Field>
                <Field label='Tanggal dokumen'>
                  <TrInput
                    type='date'
                    value={versiMode ? (target?.tanggal_dokumen ?? '') : tanggal}
                    disabled={versiMode}
                    onChange={(e) => setTanggal(e.target.value)}
                  />
                </Field>
              </div>
              <Field
                label='Keterangan'
                hint={
                  versiMode
                    ? 'Dicatat sebagai catatan versi, mis. "Pindaian ulang, tanda tangan lebih jelas".'
                    : undefined
                }
              >
                <TrTextarea
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  rows={2}
                  maxLength={versiMode ? 500 : 1000}
                />
              </Field>

              <div className='border-line flex flex-col gap-3 border-t pt-4'>
                <TrCheckbox
                  checked={versiMode}
                  onChange={setVersiMode}
                  disabled={opsiVersi.length === 0}
                  label={
                    <span className='text-ink font-medium'>
                      Simpan sebagai versi baru dari dokumen yang ada
                    </span>
                  }
                />
                {versiMode && (
                  <Field
                    label='Dokumen yang diperbarui'
                    error={err.arsip}
                    hint={target ? `Akan menjadi versi ${target.versi_terkini + 1}.` : undefined}
                    className='pl-[26px]'
                  >
                    <TrSelect
                      value={arsipId}
                      invalid={!!err.arsip}
                      onChange={(e) => setArsipId(e.target.value)}
                    >
                      <option value=''>Pilih dokumen</option>
                      {opsiVersi.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.jenis_dokumen} · v{a.versi_terkini} · {tgl(a.updated_at)}
                        </option>
                      ))}
                    </TrSelect>
                  </Field>
                )}
              </div>

              <div className='flex flex-wrap items-center justify-end gap-3'>
                <TrButton
                  variant='secondary'
                  onClick={() => router.push(backHref)}
                  disabled={simpan.isPending}
                >
                  Batal
                </TrButton>
                <TrButton
                  icon={<Lu.Archive className='size-4' />}
                  disabled={!valid}
                  loading={simpan.isPending}
                  loadingText='Menyimpan…'
                  onClick={submit}
                >
                  Simpan ke arsip
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'NIP', value: nip(g.nip) || '—' },
                {
                  label: 'Arsip saat ini',
                  value: ringkas.data
                    ? [
                        `${ringkas.data.total} dokumen`,
                        katRingkas &&
                          `${ringkas.data.per_kategori[katRingkas as ArsipKategori] ?? 0} kategori ${kategoriLabel(katRingkas)}`
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : '…'
                }
              ]}
            />
            <ProgressPanel
              steps={[
                { label: 'Pilih guru', state: 'done' },
                {
                  label: 'Unggah & isi metadata',
                  note: 'Anda',
                  state: 'current'
                },
                {
                  label: 'Validasi format & ukuran',
                  note: errBerkas || errLampiran ? 'Perlu diperbaiki' : undefined,
                  state: valid ? 'done' : 'todo'
                },
                { label: 'Simpan & catat log', state: 'todo' }
              ]}
            />
          </>
        }
      />
    </>
  );
}
