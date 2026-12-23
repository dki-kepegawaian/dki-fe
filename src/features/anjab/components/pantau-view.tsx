'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { TrPage } from '@/components/teralur/page';
import { StatusBadge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import { DateInput } from '@/components/teralur/tanggal';
import {
  Callout,
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  PageTitle,
  Pager,
  Panel,
  PanelTitle,
  PersonCell,
  RowLink,
  SkeletonRows,
  TableFooter,
  TrButton,
  TrInput,
  TrTable
} from '@/components/teralur/ui';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { rentang, tgl, tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import { anjabKeys, periodeQuery, sekolahListQuery, sekolahSemuaQuery } from '../api/queries';
import { getSekolahSemua, kirimPengingat, perpanjangTenggat } from '../api/service';
import type { AnjabSekolah, Periode } from '../api/types';
import { sisaHari } from '../periode';
import { PeriodeSwitcher } from './periode-switcher';
import { LinkButton, StafProgres, isStaf, terkirim, unduhCsv, usePeriodeAktif } from './shared';

const STATUS_OPSI = [
  { value: '', label: 'Semua status' },
  { value: 'draf', label: 'Draf' },
  { value: 'dikirim', label: 'Dikirim' },
  { value: 'dikembalikan', label: 'Dikembalikan' },
  { value: 'ditetapkan', label: 'Ditetapkan' }
];

/** A3 · Masa Pembaruan Data (Staf Sudin, Pimpinan, Admin). */
export function PantauView() {
  const { data: me } = useMe();
  const { list, items, aktif, saatIni, setPeriodeId } = usePeriodeAktif();
  const staf = isStaf(me?.role);
  const detail = useQuery({
    ...periodeQuery(aktif?.id ?? ''),
    enabled: !!aktif
  });

  const crumb = aktif ? `Analisis Jabatan / Periode ${aktif.tahun_ajaran}` : 'Analisis Jabatan';

  if (list.isLoading || (aktif && detail.isLoading))
    return (
      <TrPage crumb={crumb}>
        <Panel>
          <SkeletonRows />
        </Panel>
      </TrPage>
    );

  const err = list.error || detail.error;
  if (err)
    return (
      <TrPage crumb={crumb}>
        <Panel>
          <ErrorState
            message={err instanceof ApiError ? err.message : undefined}
            onRetry={() => {
              void list.refetch();
              void detail.refetch();
            }}
          />
        </Panel>
      </TrPage>
    );

  if (!aktif || !saatIni || !detail.data)
    return (
      <TrPage crumb={crumb}>
        <PageTitle
          title='Analisis Jabatan'
          description='Kebutuhan guru per mapel dihitung dari rombel dan data guru setiap sekolah.'
        />
        <Panel>
          <EmptyState
            icon={<Lu.ChartColumn className='size-5' />}
            title='Belum ada periode Anjab'
            description={
              staf
                ? 'Buat periode dan parameter perhitungan untuk memulai pembaruan data sekolah.'
                : 'Staf Sudin belum membuat periode analisis jabatan.'
            }
            action={
              staf ? (
                <LinkButton href='/dashboard/anjab/periode' icon={<Lu.Plus className='size-4' />}>
                  Buat periode
                </LinkButton>
              ) : undefined
            }
          />
        </Panel>
      </TrPage>
    );

  return (
    <TrPage crumb={crumb}>
      <Pantau
        periode={detail.data}
        staf={staf}
        periodeList={items}
        saatIni={saatIni}
        onPeriode={setPeriodeId}
      />
    </TrPage>
  );
}

function Pantau({
  periode,
  staf,
  periodeList,
  saatIni,
  onPeriode
}: {
  periode: Periode;
  staf: boolean;
  periodeList: Periode[];
  saatIni: Periode;
  onPeriode: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useQueryStates(
    {
      q: parseAsString.withDefault(''),
      status: parseAsString.withDefault(''),
      kecamatan: parseAsString.withDefault(''),
      jenjang: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const [search, setSearch] = React.useState(f.q);
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (search !== f.q) void setF({ q: search, page: 1 });
    }, 350);
    return () => clearTimeout(t);
  }, [search, f.q, setF]);

  const filter = {
    periode_id: periode.id,
    search: f.q || undefined,
    status: f.status || undefined,
    kecamatan: f.kecamatan || undefined,
    jenjang: f.jenjang || undefined,
    page: f.page,
    per_page: 10
  };
  const daftar = useQuery(sekolahListQuery(filter));
  const semua = useQuery(sekolahSemuaQuery(periode.id));
  const kecamatan = React.useMemo(
    () => [...new Set((semua.data ?? []).map((s) => s.sekolah.kecamatan).filter(Boolean))].sort(),
    [semua.data]
  );

  const [tenggatOpen, setTenggatOpen] = React.useState(false);
  const [pengingatOpen, setPengingatOpen] = React.useState(false);

  const p = periode.progres ?? {
    draf: 0,
    dikirim: 0,
    dikembalikan: 0,
    ditetapkan: 0,
    total: 0
  };
  const belum = p.draf + p.dikembalikan;
  const sisa = sisaHari(periode.tanggal_tutup);

  const pengingat = useMutation({
    mutationFn: () => kirimPengingat(periode.id),
    onSuccess: (r) => {
      setPengingatOpen(false);
      toast.success('Pengingat terkirim', {
        description: `${r.jumlah_sekolah} sekolah · Periode ${periode.tahun_ajaran}`
      });
    },
    onError: (e) => toast.error('Gagal mengirim pengingat', { description: e.message })
  });

  const rekap = useMutation({
    mutationFn: () => getSekolahSemua(periode.id),
    onSuccess: (rows) =>
      unduhCsv(`rekap_pembaruan_anjab_${periode.tahun_ajaran.replace('/', '-')}.csv`, [
        [
          'NPSN',
          'Sekolah',
          'Jenjang',
          'Kecamatan',
          'Rombel',
          'Guru',
          'Status',
          'Kiriman ke',
          'Tenggat'
        ],
        ...rows.map((r) => [
          r.sekolah.npsn,
          r.sekolah.nama,
          r.sekolah.jenjang,
          r.sekolah.kecamatan,
          r.jumlah_rombel,
          r.jumlah_guru,
          r.status,
          r.kiriman_ke,
          r.tenggat
        ])
      ]),
    onError: (e) => toast.error('Gagal mengunduh rekap', { description: e.message })
  });

  const columns: Column<AnjabSekolah>[] = [
    {
      key: 'sekolah',
      header: 'Sekolah',
      width: 'flex',
      cell: (r) => (
        <PersonCell
          large
          name={r.sekolah.nama}
          sub={`NPSN ${r.sekolah.npsn}${r.sekolah.kecamatan ? ` · ${r.sekolah.kecamatan}` : ''}`}
        />
      )
    },
    {
      key: 'data',
      header: 'Data',
      width: 180,
      cell: (r) => `${r.jumlah_rombel} rombel · ${r.jumlah_guru} guru`
    },
    {
      key: 'status',
      header: 'Status',
      width: 170,
      cell: (r) => <StatusBadge modul='anjab' status={r.status} />
    },
    {
      key: 'tenggat',
      header: 'Tenggat',
      width: 150,
      cell: (r) => tgl(r.tenggat)
    },
    {
      key: 'aksi',
      header: '',
      width: 90,
      align: 'right',
      cell: (r) => (
        <RowLink href={`/dashboard/anjab/sekolah/${r.id}`}>
          {staf && r.status === 'dikirim' ? 'Tinjau' : 'Buka'}
        </RowLink>
      )
    }
  ];

  const pg = daftar.data?.pagination;
  const adaFilter = !!(f.q || f.status || f.kecamatan || f.jenjang);
  const hapusFilter = () => {
    setSearch('');
    void setF(null);
  };

  return (
    <>
      <PageTitle
        title='Analisis Jabatan'
        description='Hitungan kebutuhan guru per sekolah untuk satu tahun ajaran.'
        action={
          <>
            {periode.terkunci && (
              <LinkButton
                variant='ghost'
                href={`/dashboard/anjab/monitoring?periode=${periode.id}`}
                icon={<Lu.ChartColumn className='size-4' />}
              >
                Monitoring
              </LinkButton>
            )}
            <TrButton
              variant='ghost'
              icon={<Lu.Download className='size-4' />}
              loading={rekap.isPending}
              loadingText='Menyiapkan…'
              onClick={() => rekap.mutate()}
            >
              Unduh rekap
            </TrButton>
            {staf && (
              <LinkButton
                variant='secondary'
                href='/dashboard/anjab/periode'
                icon={<Lu.Plus className='size-4' />}
              >
                Buat periode baru
              </LinkButton>
            )}
          </>
        }
      />
      <PeriodeSwitcher
        items={periodeList}
        aktif={periode}
        saatIni={saatIni}
        onChange={(id) => {
          // Halaman dan kecamatan periode ini belum tentu ada di periode lain.
          setSearch('');
          void setF(null);
          onPeriode(id);
        }}
      />
      <DetailLayout
        main={
          <>
            {!periode.terkunci ? (
              <Panel className='flex flex-col gap-4'>
                <PanelTitle>Masa pembaruan belum dibuka</PanelTitle>
                <Callout tone='neutral' icon={<Lu.Clock3 className='size-[18px]' />}>
                  {staf
                    ? 'Atur parameter, impor data master, lalu buka masa pembaruan agar sekolah bisa memperbarui rombel dan data guru.'
                    : 'Staf Sudin sedang menyiapkan parameter dan data master periode ini.'}
                </Callout>
                {staf && (
                  <div className='flex flex-wrap justify-end gap-3'>
                    <LinkButton
                      variant='secondary'
                      href={`/dashboard/anjab/periode?id=${periode.id}`}
                      icon={<Lu.Settings2 className='size-4' />}
                    >
                      Atur parameter
                    </LinkButton>
                    <LinkButton
                      href={`/dashboard/anjab/periode/${periode.id}/impor`}
                      icon={<Lu.FileUp className='size-4' />}
                    >
                      Impor data & buka pembaruan
                    </LinkButton>
                  </div>
                )}
              </Panel>
            ) : (
              <>
                <Panel className='flex flex-col gap-4'>
                  <PanelTitle
                    action={
                      <span className='text-ink-2 text-xs'>
                        {sisa > 0
                          ? `Sisa ${sisa} hari`
                          : sisa === 0
                            ? 'Tenggat hari ini'
                            : 'Tenggat lewat'}
                      </span>
                    }
                  >
                    Pengisian data oleh sekolah
                  </PanelTitle>
                  <p className='text-ink-2 text-sm leading-[1.5]'>
                    Pada {rentang(periode.tanggal_buka, periode.tanggal_tutup)}, tiap sekolah
                    mengisi jumlah rombel dan data gurunya. Sudin lalu meninjau dan menetapkan
                    hasilnya, sehingga terlihat sekolah yang kurang atau lebih guru.{' '}
                    <Link
                      href={`/dashboard/anjab/periode?id=${periode.id}`}
                      className='text-action font-medium hover:underline'
                    >
                      Lihat parameter perhitungan
                    </Link>
                  </p>
                  <div className='flex items-baseline gap-3'>
                    <span className='text-ink text-[28px] leading-none font-semibold'>
                      {terkirim(p)}
                    </span>
                    <span className='text-ink-2 text-sm'>
                      dari {p.total} sekolah sudah mengirim
                    </span>
                  </div>
                  <ProgresBar p={p} />
                </Panel>
                {staf && (
                  <Panel className='flex flex-col gap-4'>
                    <PanelTitle>Sekolah yang belum mengirim</PanelTitle>
                    <Callout
                      tone='neutral'
                      icon={<Lu.Clock3 className='size-[18px]' />}
                      title={
                        belum ? `${belum} sekolah belum mengirim` : 'Semua sekolah sudah mengirim'
                      }
                    >
                      {belum
                        ? `Kirim pengingat sebelum tenggat ${tgl(periode.tanggal_tutup)}.`
                        : 'Lanjutkan peninjauan kiriman sekolah.'}
                    </Callout>
                    <div className='flex flex-wrap justify-end gap-2'>
                      <TrButton
                        variant='secondary'
                        icon={<Lu.CalendarDays className='size-4' />}
                        onClick={() => setTenggatOpen(true)}
                      >
                        Perpanjang tenggat
                      </TrButton>
                      <TrButton
                        icon={<Lu.Send className='size-4' />}
                        disabled={belum === 0}
                        onClick={() => setPengingatOpen(true)}
                      >
                        Kirim pengingat ke {belum} sekolah
                      </TrButton>
                    </div>
                  </Panel>
                )}
              </>
            )}
          </>
        }
        aside={<StafProgres periode={periode} />}
      />

      <div className='flex w-full flex-wrap items-end gap-3'>
        <Field label='Cari sekolah' className='w-full md:w-[360px]'>
          <div className='relative'>
            <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
            <TrInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Nama sekolah atau NPSN'
              className='pl-10'
            />
          </div>
        </Field>
        <Field label='Status' className='w-full sm:w-[200px]'>
          <TrSelect
            value={f.status}
            onChange={(e) => void setF({ status: e.target.value, page: 1 })}
          >
            {STATUS_OPSI.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </TrSelect>
        </Field>
        <Field label='Jenjang' className='w-full sm:w-[160px]'>
          <TrSelect
            value={f.jenjang}
            onChange={(e) => void setF({ jenjang: e.target.value, page: 1 })}
          >
            <option value=''>Semua jenjang</option>
            {periode.jenjang.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </TrSelect>
        </Field>
        <Field label='Kecamatan' className='w-full sm:w-[200px]'>
          <TrSelect
            value={f.kecamatan}
            onChange={(e) => void setF({ kecamatan: e.target.value, page: 1 })}
          >
            <option value=''>Semua kecamatan</option>
            {kecamatan.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </TrSelect>
        </Field>
        {adaFilter && (
          <TrButton variant='ghost' onClick={hapusFilter}>
            Hapus filter
          </TrButton>
        )}
        <div className='flex-1' />
        {pg && (
          <TableFooter>
            Menampilkan {daftar.data?.data.length ?? 0} dari {pg.total}
          </TableFooter>
        )}
      </div>

      {daftar.error ? (
        <Panel>
          <ErrorState
            message={daftar.error instanceof ApiError ? daftar.error.message : undefined}
            onRetry={() => void daftar.refetch()}
          />
        </Panel>
      ) : (
        <TrTable
          columns={columns}
          rows={daftar.data?.data}
          rowKey={(r) => r.id}
          loading={daftar.isLoading}
          empty={
            <EmptyState
              icon={<Lu.School className='size-5' />}
              title={
                adaFilter ? 'Tidak ada sekolah yang cocok' : 'Belum ada sekolah di periode ini'
              }
              description={
                adaFilter
                  ? 'Ubah kata kunci atau filter status, jenjang, dan kecamatan.'
                  : 'Sekolah muncul setelah data master diimpor atau masa pembaruan dibuka.'
              }
              action={
                adaFilter ? (
                  <TrButton variant='secondary' size='sm' onClick={hapusFilter}>
                    Hapus filter
                  </TrButton>
                ) : undefined
              }
            />
          }
          footer={
            pg && pg.max_page > 1 ? (
              <Pager
                page={pg.page}
                maxPage={pg.max_page}
                total={pg.total}
                shown={daftar.data?.data.length ?? 0}
                onPage={(page) => void setF({ page })}
              />
            ) : undefined
          }
        />
      )}

      {tenggatOpen && (
        <TenggatDialog
          open={tenggatOpen}
          onOpenChange={setTenggatOpen}
          periode={periode}
          onDone={() => void qc.invalidateQueries({ queryKey: anjabKeys.all })}
        />
      )}
      <ConfirmDialog
        open={pengingatOpen}
        onOpenChange={setPengingatOpen}
        title={`Kirim pengingat ke ${belum} sekolah?`}
        items={[
          {
            label: 'Penerima',
            value: `Operator ${belum} sekolah berstatus Draf atau Dikembalikan`
          },
          { label: 'Tenggat', value: tglPanjang(periode.tanggal_tutup) }
        ]}
        consequence='Operator sekolah menerima notifikasi untuk melengkapi dan mengirim data Anjab.'
        confirmLabel='Ya, kirim pengingat'
        loadingText='Mengirim…'
        loading={pengingat.isPending}
        onConfirm={() => pengingat.mutate()}
      />
    </>
  );
}

function ProgresBar({ p }: { p: NonNullable<Periode['progres']> }) {
  const seg = [
    { label: 'Ditetapkan', n: p.ditetapkan, cls: 'bg-data-selesai' },
    { label: 'Dikirim', n: p.dikirim, cls: 'bg-data-diproses' },
    { label: 'Dikembalikan', n: p.dikembalikan, cls: 'bg-data-tindakan' },
    { label: 'Draf', n: p.draf, cls: 'bg-ink-3' }
  ];
  return (
    <div className='flex flex-col gap-3'>
      <div className='bg-sunken flex h-2 w-full overflow-hidden rounded-full'>
        {p.total > 0 &&
          seg.map((s) =>
            s.n ? (
              <div key={s.label} className={s.cls} style={{ width: `${(s.n / p.total) * 100}%` }} />
            ) : null
          )}
      </div>
      <div className='flex flex-wrap gap-x-5 gap-y-1.5'>
        {seg.map((s) => (
          <span
            key={s.label}
            className='text-ink flex items-center gap-1.5 text-[13px] font-medium'
          >
            <span className={cn('size-2 rounded-full', s.cls)} />
            {s.label} · {s.n}
          </span>
        ))}
      </div>
    </div>
  );
}

function TenggatDialog({
  open,
  onOpenChange,
  periode,
  onDone
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  periode: Periode;
  onDone: () => void;
}) {
  const [tanggal, setTanggal] = React.useState('');
  const [error, setError] = React.useState<string>();
  const save = useMutation({
    mutationFn: () => perpanjangTenggat(periode.id, tanggal),
    onSuccess: (p) => {
      onDone();
      onOpenChange(false);
      toast.success('Tenggat diperpanjang', {
        description: `Periode ${p.tahun_ajaran} · hingga ${tgl(p.tanggal_tutup)}`
      });
    },
    onError: (e) => toast.error('Gagal memperpanjang tenggat', { description: e.message })
  });
  const submit = () => {
    if (!tanggal) return setError('Pilih tanggal tenggat baru.');
    if (tanggal <= periode.tanggal_tutup)
      return setError(`Tenggat baru harus setelah ${tgl(periode.tanggal_tutup)}.`);
    save.mutate();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent
        showCloseButton={false}
        className='bg-surface flex w-[480px] max-w-[calc(100%-2rem)] flex-col gap-5 rounded-[20px] p-7 ring-0 sm:max-w-[480px]'
      >
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          Perpanjang tenggat
        </DialogTitle>
        <DialogDescription className='text-ink-2 text-sm leading-[1.5]'>
          Tenggat saat ini {tglPanjang(periode.tanggal_tutup)}. Sekolah yang belum mengirim menerima
          notifikasi tenggat baru.
        </DialogDescription>
        <Field label='Tenggat baru' required error={error}>
          <DateInput
            value={tanggal}
            min={periode.tanggal_tutup}
            invalid={!!error}
            onChange={(v) => {
              setTanggal(v);
              setError(undefined);
            }}
          />
        </Field>
        <div className='flex flex-wrap justify-end gap-3'>
          <TrButton
            variant='secondary'
            disabled={save.isPending}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </TrButton>
          <TrButton loading={save.isPending} loadingText='Menyimpan…' onClick={submit}>
            Simpan tenggat
          </TrButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
