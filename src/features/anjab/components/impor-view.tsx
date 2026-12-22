'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { TrPage } from '@/components/teralur/page';
import { Badge } from '@/components/teralur/status-badge';
import {
  Callout,
  type Column,
  DetailLayout,
  ErrorState,
  FilePicker,
  FileRow,
  PageTitle,
  Panel,
  PanelTitle,
  SkeletonRows,
  TrButton,
  TrTable,
  formatSize
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { angka, rentang, tglJam } from '@/lib/format';
import { cn } from '@/lib/utils';
import { anjabKeys, periodeQuery } from '../api/queries';
import { bukaPembaruan, downloadTemplat, imporMaster } from '../api/service';
import type { GalatImpor, ImporHasil, Periode } from '../api/types';
import { StafProgres, isStaf, tingkatTanpaBeban, unduhCsv } from './shared';

const MAKS = 10 * 1024 * 1024;

export function ImporView({ id }: { id: string }) {
  const periode = useQuery(periodeQuery(id));
  const { data: me } = useMe();
  const ta = periode.data?.tahun_ajaran;
  return (
    <TrPage crumb={`Analisis Jabatan / Periode ${ta ?? '…'} / Impor data master`}>
      {periode.isLoading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : periode.error || !periode.data ? (
        <Panel>
          <ErrorState
            message={periode.error instanceof ApiError ? periode.error.message : undefined}
            onRetry={() => void periode.refetch()}
          />
        </Panel>
      ) : (
        <Impor periode={periode.data} canEdit={isStaf(me?.role)} />
      )}
    </TrPage>
  );
}

function Impor({ periode, canEdit }: { periode: Periode; canEdit: boolean }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [file, setFile] = React.useState<File | null>(null);
  const [waktu, setWaktu] = React.useState<Date | null>(null);
  const [hasil, setHasil] = React.useState<ImporHasil | null>(null);
  const [tersimpan, setTersimpan] = React.useState<ImporHasil | null>(null);
  const [fileError, setFileError] = React.useState<string>();
  const [confirmBuka, setConfirmBuka] = React.useState(false);
  const pickerRef = React.useRef<HTMLInputElement>(null);

  const templat = useMutation({
    mutationFn: () => downloadTemplat(periode.id, periode.tahun_ajaran),
    onError: (e) => toast.error('Gagal mengunduh templat', { description: e.message })
  });

  const validasi = useMutation({
    mutationFn: (f: File) => imporMaster(periode.id, f, false),
    onSuccess: (r) => {
      setHasil(r);
      setTersimpan(null);
    },
    onError: (e) => {
      setHasil(null);
      setFileError(e.message);
      toast.error('Berkas tidak bisa dibaca', { description: e.message });
    }
  });

  const simpan = useMutation({
    mutationFn: (f: File) => imporMaster(periode.id, f, true),
    onSuccess: (r) => {
      setHasil(r);
      setTersimpan(r);
      void qc.invalidateQueries({ queryKey: anjabKeys.all });
      toast.success(`${angka(r.baris_valid)} baris valid tersimpan`, {
        description: `${r.nama_berkas} · Periode ${periode.tahun_ajaran}`
      });
    },
    onError: (e) => toast.error('Gagal menyimpan impor', { description: e.message })
  });

  const buka = useMutation({
    mutationFn: () => bukaPembaruan(periode.id),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: anjabKeys.all });
      setConfirmBuka(false);
      toast.success('Masa pembaruan dibuka', {
        description: `Periode ${p.tahun_ajaran} · ${p.progres?.total ?? 0} sekolah`
      });
      router.push(`/dashboard/anjab?periode=${p.id}`);
    },
    onError: (e) => toast.error('Gagal membuka masa pembaruan', { description: e.message })
  });

  const pilih = (f: File | null) => {
    setFileError(undefined);
    setHasil(null);
    setTersimpan(null);
    if (!f) {
      setFile(null);
      return;
    }
    if (!f.name.toLowerCase().endsWith('.xlsx')) {
      setFile(null);
      setFileError('Pakai berkas .xlsx dari templat resmi.');
      return;
    }
    if (f.size > MAKS) {
      setFile(null);
      setFileError('Ukuran berkas lebih dari 10 MB.');
      return;
    }
    setFile(f);
    setWaktu(new Date());
    validasi.mutate(f);
  };

  const galat = hasil?.galat ?? [];
  const columns: Column<GalatImpor>[] = [
    { key: 'baris', header: 'Baris', width: 64, cell: (g) => g.baris },
    { key: 'lembar', header: 'Lembar', width: 90, cell: (g) => g.lembar },
    { key: 'kolom', header: 'Kolom', width: 110, cell: (g) => g.kolom },
    {
      key: 'nilai',
      header: 'Nilai',
      width: 'flex',
      cell: (g) => <span className='truncate'>{g.nilai || '(kosong)'}</span>
    },
    {
      key: 'masalah',
      header: 'Masalah',
      width: 260,
      align: 'right',
      cell: (g) => (
        <Badge tone={g.nilai ? 'ditolak' : 'tindakan'} className='max-w-full whitespace-normal'>
          {g.masalah}
        </Badge>
      )
    }
  ];

  const unduhGalat = () =>
    unduhCsv(`galat_impor_anjab_${periode.tahun_ajaran.replace('/', '-')}.csv`, [
      ['Baris', 'Lembar', 'Kolom', 'Nilai', 'Masalah'],
      ...galat.map((g) => [g.baris, g.lembar, g.kolom, g.nilai, g.masalah])
    ]);

  const tanpaBeban = tingkatTanpaBeban(periode);
  const sedang = validasi.isPending || simpan.isPending;

  return (
    <>
      <PageTitle
        back={{
          href: `/dashboard/anjab/periode?id=${periode.id}`,
          label: `Kembali ke periode ${periode.tahun_ajaran}`
        }}
        title='Impor data master Anjab'
        description={`Sekolah, rombel, guru · Periode ${periode.tahun_ajaran}`}
        action={
          canEdit ? (
            <TrButton
              variant='ghost'
              icon={<Lu.Download className='size-4' />}
              loading={templat.isPending}
              loadingText='Mengunduh…'
              onClick={() => templat.mutate()}
            >
              Unduh templat
            </TrButton>
          ) : undefined
        }
      />
      <DetailLayout
        main={
          periode.terkunci ? (
            <Panel className='flex flex-col gap-4'>
              <Callout tone='success' title='Masa pembaruan sudah dibuka'>
                Data master tidak bisa diimpor lagi. Sekolah sedang memperbarui rombel dan data guru
                ({rentang(periode.tanggal_buka, periode.tanggal_tutup)}).
              </Callout>
              <div className='flex justify-end'>
                <TrButton onClick={() => router.push(`/dashboard/anjab?periode=${periode.id}`)}>
                  Pantau pembaruan
                </TrButton>
              </div>
            </Panel>
          ) : !canEdit ? (
            <Panel>
              <Callout tone='neutral'>Impor data master hanya dilakukan Staf Sudin.</Callout>
            </Panel>
          ) : (
            <>
              <Panel className='flex flex-col gap-4'>
                <PanelTitle>File spreadsheet</PanelTitle>
                <input
                  ref={pickerRef}
                  type='file'
                  accept='.xlsx'
                  className='hidden'
                  onChange={(e) => {
                    pilih(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
                {file ? (
                  <FileRow
                    name='Data master Anjab'
                    meta={[
                      file.name,
                      hasil ? `${angka(hasil.total_baris)} baris` : null,
                      formatSize(file.size),
                      waktu ? `diunggah ${tglJam(waktu)}` : null
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    action={
                      <TrButton
                        variant='ghost'
                        size='sm'
                        disabled={sedang}
                        icon={<Lu.RefreshCw className='size-3.5' />}
                        onClick={() => pickerRef.current?.click()}
                      >
                        Ganti
                      </TrButton>
                    }
                  />
                ) : (
                  <FilePicker
                    file={null}
                    onChange={pilih}
                    accept='.xlsx'
                    label='Pilih file spreadsheet'
                    hint='Berkas .xlsx dari templat resmi · maks 10 MB'
                    invalid={!!fileError}
                  />
                )}
                {fileError ? (
                  <p className='text-st-ditolak-fg flex items-center gap-1.5 text-xs'>
                    <Lu.CircleAlert className='size-3.5' />
                    {fileError}
                  </p>
                ) : (
                  <p className='text-ink-2 text-xs'>
                    Pakai templat resmi (lembar Sekolah, Rombel, Guru). Maks. 10 MB.
                  </p>
                )}
              </Panel>

              {(validasi.isPending || hasil) && (
                <Panel className='flex flex-col gap-4'>
                  <PanelTitle>Hasil validasi</PanelTitle>
                  {validasi.isPending || !hasil ? (
                    <SkeletonRows rows={3} />
                  ) : (
                    <>
                      <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                        <Angka
                          value={hasil.total_baris}
                          label='Total baris'
                          className='bg-sunken text-ink'
                        />
                        <Angka
                          value={hasil.baris_valid}
                          label='Baris valid'
                          className='bg-st-selesai-bg text-st-selesai-fg'
                        />
                        <Angka
                          value={hasil.baris_bermasalah}
                          label='Baris bermasalah'
                          className='bg-st-tindakan-bg text-st-tindakan-fg'
                        />
                      </div>
                      {tersimpan ? (
                        <Callout
                          tone='success'
                          title={`${angka(tersimpan.baris_valid)} baris tersimpan`}
                        >
                          {Object.entries(tersimpan.valid_per_lembar ?? {})
                            .map(([k, v]) => `${k} ${angka(v)}`)
                            .join(' · ')}
                          . Buka masa pembaruan agar sekolah bisa memperbarui rombel dan data guru.
                        </Callout>
                      ) : hasil.baris_bermasalah > 0 ? (
                        <Callout
                          tone='warning'
                          title={`${angka(hasil.baris_bermasalah)} baris tidak ikut disimpan`}
                        >
                          Perbaiki di spreadsheet lalu impor ulang, atau simpan{' '}
                          {angka(hasil.baris_valid)} baris valid sekarang.
                        </Callout>
                      ) : (
                        <Callout tone='success' title='Semua baris valid'>
                          Simpan {angka(hasil.baris_valid)} baris untuk memakai data ini.
                        </Callout>
                      )}
                      {galat.length > 0 && (
                        <TrTable
                          columns={columns}
                          rows={galat}
                          rowKey={(g, i) => `${g.lembar}-${g.baris}-${g.kolom}-${i}`}
                        />
                      )}
                      <div className='flex flex-wrap items-center gap-3'>
                        <TrButton
                          variant='ghost'
                          icon={<Lu.Upload className='size-4' />}
                          disabled={sedang}
                          onClick={() => pickerRef.current?.click()}
                        >
                          Impor ulang
                        </TrButton>
                        <div className='flex-1' />
                        {galat.length > 0 && (
                          <TrButton
                            variant='ghost'
                            icon={<Lu.Download className='size-4' />}
                            onClick={unduhGalat}
                          >
                            Unduh daftar galat
                          </TrButton>
                        )}
                        {tersimpan ? (
                          <TrButton
                            icon={<Lu.Send className='size-4' />}
                            onClick={() => setConfirmBuka(true)}
                          >
                            Buka masa pembaruan
                          </TrButton>
                        ) : (
                          <TrButton
                            icon={<Lu.Save className='size-4' />}
                            disabled={hasil.baris_valid === 0}
                            loading={simpan.isPending}
                            loadingText='Menyimpan…'
                            onClick={() => file && simpan.mutate(file)}
                          >
                            Simpan {angka(hasil.baris_valid)} baris valid
                          </TrButton>
                        )}
                      </div>
                    </>
                  )}
                </Panel>
              )}

              {!hasil && !validasi.isPending && (
                <Panel className='flex flex-col gap-3'>
                  <PanelTitle sub='Data master yang sudah tersimpan tetap dipakai. Sekolah yang tidak ada di berkas tetap ikut dengan data kosong.'>
                    Sudah mengimpor sebelumnya?
                  </PanelTitle>
                  <div className='flex flex-wrap justify-end gap-3'>
                    <TrButton variant='secondary' onClick={() => setConfirmBuka(true)}>
                      Buka masa pembaruan
                    </TrButton>
                  </div>
                </Panel>
              )}
            </>
          )
        }
        aside={<StafProgres periode={periode} step={periode.terkunci ? undefined : 2} />}
      />
      <ConfirmDialog
        open={confirmBuka && !!tanpaBeban}
        onOpenChange={setConfirmBuka}
        title='Masa pembaruan belum bisa dibuka'
        consequence={`Beban JP mapel wajib ${tanpaBeban} belum diisi. Lengkapi dulu di pengaturan periode, karena kebutuhan guru dihitung dari sana.`}
        cancelLabel='Tutup'
        confirmLabel='Atur parameter'
        onConfirm={() => router.push(`/dashboard/anjab/periode?id=${periode.id}`)}
      />
      <ConfirmDialog
        open={confirmBuka && !tanpaBeban}
        onOpenChange={setConfirmBuka}
        title={`Buka masa pembaruan ${periode.tahun_ajaran}?`}
        items={[
          {
            label: 'Periode pembaruan',
            value: rentang(periode.tanggal_buka, periode.tanggal_tutup)
          },
          { label: 'Jenjang', value: periode.jenjang.join(', ') },
          {
            label: 'Jam wajib mengajar',
            value: `${periode.jam_wajib} JP / minggu`
          }
        ]}
        consequence='Operator semua sekolah menerima notifikasi dan bisa memperbarui data. Parameter dan data master terkunci setelah ini.'
        confirmLabel='Ya, buka pembaruan'
        loadingText='Membuka…'
        loading={buka.isPending}
        onConfirm={() => buka.mutate()}
      />
    </>
  );
}

function Angka({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-[14px] px-4 py-3.5', className)}>
      <p className='text-xl leading-[1.25] font-semibold'>{angka(value)}</p>
      <p className='text-[13px] leading-[1.4]'>{label}</p>
    </div>
  );
}
