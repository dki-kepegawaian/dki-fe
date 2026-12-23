'use client';

// Logbook harian P3K PW: rekap bulanan per pegawai dan daftar catatan seorang pegawai.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import {
  type Column,
  EmptyState,
  ErrorState,
  Field,
  InfoGrid,
  PageTitle,
  Pager,
  Panel,
  PersonCell,
  RowLink,
  TrButton,
  TrInput,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { bulanTahun, hariTgl } from '@/lib/format';
import {
  ajukanLogbook,
  hapusLogbook,
  type Logbook,
  logbookBulanQuery,
  logbookKeys,
  type LogbookRekap,
  logbookRekapQuery
} from '../api/logbook';
import {
  hariIni,
  KEHADIRAN,
  LogbookBadge,
  LogbookFormDialog,
  LogbookPeriksaDialog
} from './logbook-dialogs';
import { desimal } from './shared';

const bulanSah = (v: string) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : hariIni().slice(0, 7));

function PilihBulan({ bulan, onChange }: { bulan: string; onChange: (b: string) => void }) {
  return (
    <Field label='Bulan' className='w-full sm:w-[220px]'>
      <TrInput
        type='month'
        value={bulan}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </Field>
  );
}

const tidakAktif = (r: LogbookRekap) =>
  (['izin', 'cuti', 'sakit', 'libur'] as const)
    .filter((k) => r[k] > 0)
    .map((k) => `${KEHADIRAN[k]} ${r[k]}`)
    .join(' · ') || '—';

/* ---------------------------------------------------------------- Rekap */

export function LogbookRekapView() {
  const { data: me } = useMe();
  const [q, setQ] = useQueryStates(
    {
      bulan: parseAsString.withDefault(''),
      search: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const bulan = bulanSah(q.bulan);
  const [cari, setCari] = React.useState(q.search);
  React.useEffect(() => {
    if (cari === q.search) return;
    const t = setTimeout(() => setQ({ search: cari || null, page: null }), 350);
    return () => clearTimeout(t);
  }, [cari, q.search, setQ]);
  const list = useQuery({
    ...logbookRekapQuery({ bulan, search: q.search.trim() || undefined, page: q.page }),
    placeholderData: keepPreviousData
  });

  const columns: Column<LogbookRekap>[] = [
    {
      key: 'pegawai',
      header: 'Pegawai',
      width: 'flex',
      cell: (r) => (
        <PersonCell
          large
          name={r.pendidik.nama}
          sub={me?.role === 'operator_sekolah' ? r.pendidik.jabatan : r.sekolah?.nama}
        />
      )
    },
    { key: 'hadir', header: 'Hadir', width: 70, cell: (r) => r.hadir },
    { key: 'tidak', header: 'Tidak aktif', width: 170, cell: tidakAktif },
    { key: 'menunggu', header: 'Diajukan', width: 80, cell: (r) => r.diajukan },
    { key: 'perbaikan', header: 'Perbaikan', width: 85, cell: (r) => r.perlu_perbaikan },
    { key: 'verif', header: 'Terverifikasi', width: 100, cell: (r) => r.terverifikasi },
    { key: 'nilai', header: 'Rata-rata nilai', width: 105, cell: (r) => desimal(r.rata_nilai) },
    {
      key: 'aksi',
      header: '',
      width: 80,
      align: 'right',
      cell: (r) => (
        <RowLink href={`/dashboard/kinerja-p3k/logbook/${r.pendidik.id}?bulan=${bulan}`}>
          Buka
        </RowLink>
      )
    }
  ];

  return (
    <>
      <PageTitle
        back={{ href: '/dashboard/kinerja-p3k', label: 'Kinerja P3K PW' }}
        title='Logbook harian'
        description={`Rekap ${bulanTahun(`${bulan}-01`)} · ${list.data?.pagination.total ?? 0} pegawai P3K Paruh Waktu`}
      />
      <div className='flex w-full flex-wrap gap-3'>
        <PilihBulan bulan={bulan} onChange={(b) => setQ({ bulan: b, page: null })} />
        <Field label='Pegawai' className='w-full sm:w-[280px]'>
          <TrInput
            value={cari}
            placeholder='Cari nama pegawai'
            onChange={(e) => setCari(e.target.value)}
          />
        </Field>
      </div>
      {list.isError ? (
        <Panel>
          <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
        </Panel>
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(r) => r.pendidik.id}
          loading={list.isPending}
          empty={
            <EmptyState
              icon={<Lu.Users className='size-5' />}
              title={
                q.search ? 'Tidak ada pegawai yang cocok' : 'Belum ada pegawai P3K Paruh Waktu'
              }
            />
          }
          footer={
            list.data && (
              <Pager
                page={q.page}
                maxPage={list.data.pagination.max_page}
                total={list.data.pagination.total}
                shown={list.data.data.length}
                onPage={(p) => setQ({ page: p })}
              />
            )
          }
        />
      )}
    </>
  );
}

/* ---------------------------------------------------------------- Logbook seorang pegawai */

export function LogbookPegawaiView({ id }: { id: string }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const operator = me?.role === 'operator_sekolah';
  const [q, setQ] = useQueryStates({ bulan: parseAsString.withDefault('') }, { shallow: true });
  const bulan = bulanSah(q.bulan);
  const data = useQuery(logbookBulanQuery(id, bulan));
  /** undefined = tertutup, null = catatan baru. */
  const [form, setForm] = React.useState<Logbook | null>();
  const [rincian, setRincian] = React.useState<Logbook | null>(null);
  const [hapus, setHapus] = React.useState<Logbook | null>(null);
  const [ajukan, setAjukan] = React.useState(false);

  const entri = data.data?.entri ?? [];
  const nama = data.data?.pendidik.nama ?? '';
  const draf = entri.filter((e) => e.status === 'draf').length;
  const labelBulan = bulanTahun(`${bulan}-01`);

  const mHapus = useMutation({
    mutationFn: (e: Logbook) => hapusLogbook(e.id),
    onSuccess: (_, e) => {
      setHapus(null);
      void qc.invalidateQueries({ queryKey: logbookKeys.all });
      toast.success('Logbook dihapus', { description: hariTgl(e.tanggal) });
    },
    onError: (e) => toast.error('Logbook gagal dihapus', { description: e.message })
  });
  const mAjukan = useMutation({
    mutationFn: () => ajukanLogbook(id, bulan),
    onSuccess: (r) => {
      setAjukan(false);
      void qc.invalidateQueries({ queryKey: logbookKeys.all });
      toast.success('Logbook diajukan ke Sudin', { description: `${r.jumlah} catatan · ${nama}` });
    },
    onError: (e) => toast.error('Logbook gagal diajukan', { description: e.message })
  });

  const columns: Column<Logbook>[] = [
    { key: 'tanggal', header: 'Tanggal', width: 180, cell: (e) => hariTgl(e.tanggal) },
    {
      key: 'kegiatan',
      header: 'Kegiatan',
      width: 'flex',
      cell: (e) => (
        <PersonCell
          name={
            e.kehadiran === 'hadir'
              ? e.uraian
              : [KEHADIRAN[e.kehadiran], e.uraian].filter(Boolean).join(' · ')
          }
          sub={
            e.status === 'perlu_perbaikan' ? `Catatan Sudin: ${e.catatan}` : e.capaian || undefined
          }
        />
      )
    },
    { key: 'bukti', header: 'Bukti', width: 70, cell: (e) => (e.bukti ? 'Ada' : '—') },
    { key: 'nilai', header: 'Nilai', width: 60, cell: (e) => e.nilai ?? '—' },
    {
      key: 'status',
      header: 'Status',
      width: 150,
      cell: (e) => <LogbookBadge status={e.status} />
    },
    {
      key: 'aksi',
      header: '',
      width: 140,
      align: 'right',
      cell: (e) =>
        operator && (e.status === 'draf' || e.status === 'perlu_perbaikan') ? (
          <div className='flex justify-end gap-2'>
            <RowLink onClick={() => setForm(e)}>
              {e.status === 'draf' ? 'Ubah' : 'Perbaiki'}
            </RowLink>
            {e.status === 'draf' && (
              <button
                type='button'
                aria-label={`Hapus logbook ${hariTgl(e.tanggal)}`}
                onClick={() => setHapus(e)}
                className='text-st-ditolak-fg hover:bg-sunken cursor-pointer rounded-md p-1.5'
              >
                <Lu.Trash2 className='size-4' />
              </button>
            )}
          </div>
        ) : (
          <RowLink onClick={() => setRincian(e)}>
            {me?.role === 'staf_sudin' && e.status === 'diajukan' ? 'Periksa' : 'Lihat'}
          </RowLink>
        )
    }
  ];

  if (data.isError)
    return (
      <Panel>
        <ErrorState message={data.error.message} onRetry={() => data.refetch()} />
      </Panel>
    );

  const hariPertama = `${bulan}-01`;
  const jumlah = (k: Logbook['kehadiran']) => entri.filter((e) => e.kehadiran === k).length;

  return (
    <>
      <PageTitle
        back={{ href: `/dashboard/kinerja-p3k/logbook?bulan=${bulan}`, label: 'Logbook harian' }}
        title={nama || 'Logbook harian'}
        description={[data.data?.pendidik.jabatan, data.data?.sekolah?.nama]
          .filter(Boolean)
          .join(' · ')}
        action={
          operator && (
            <div className='flex flex-wrap gap-3'>
              <TrButton
                variant='secondary'
                icon={<Lu.Send className='size-4' />}
                disabled={draf === 0}
                onClick={() => setAjukan(true)}
              >
                Ajukan ke Sudin{draf > 0 ? ` (${draf})` : ''}
              </TrButton>
              <TrButton icon={<Lu.Plus className='size-4' />} onClick={() => setForm(null)}>
                Tambah logbook
              </TrButton>
            </div>
          )
        }
      />
      <PilihBulan bulan={bulan} onChange={(b) => setQ({ bulan: b })} />
      <Panel>
        <InfoGrid
          columns={3}
          items={[
            { label: 'Hadir', value: `${jumlah('hadir')} hari` },
            {
              label: 'Izin / Cuti / Sakit',
              value: `${jumlah('izin')} / ${jumlah('cuti')} / ${jumlah('sakit')} hari`
            },
            { label: 'Libur', value: `${jumlah('libur')} hari` }
          ]}
        />
      </Panel>
      <TrTable
        columns={columns}
        rows={data.data?.entri}
        rowKey={(e) => e.id}
        loading={data.isPending}
        empty={
          <EmptyState
            icon={<Lu.CalendarDays className='size-5' />}
            title={`Belum ada logbook ${labelBulan}`}
            description={
              operator ? 'Catat kegiatan, izin, cuti, sakit, atau libur per hari.' : undefined
            }
          />
        }
      />

      {form !== undefined && (
        <LogbookFormDialog
          pendidikId={id}
          entri={form}
          tanggalAwal={hariIni().startsWith(bulan) ? hariIni() : hariPertama}
          onClose={() => setForm(undefined)}
        />
      )}
      {rincian && (
        <LogbookPeriksaDialog
          nama={nama}
          entri={rincian}
          bisaPeriksa={me?.role === 'staf_sudin'}
          onClose={() => setRincian(null)}
        />
      )}
      <ConfirmDialog
        open={!!hapus}
        onOpenChange={(o) => !o && setHapus(null)}
        title='Hapus catatan logbook?'
        items={[{ label: 'Tanggal', value: hariTgl(hapus?.tanggal) }]}
        consequence='Catatan dan buktinya dihapus permanen.'
        cancelLabel='Batal'
        confirmLabel='Ya, hapus'
        loadingText='Menghapus…'
        danger
        loading={mHapus.isPending}
        onConfirm={() => hapus && mHapus.mutate(hapus)}
      />
      <ConfirmDialog
        open={ajukan}
        onOpenChange={setAjukan}
        title={`Ajukan logbook ${labelBulan}?`}
        items={[
          { label: 'Pegawai', value: nama },
          { label: 'Draf yang diajukan', value: `${draf} catatan` }
        ]}
        consequence='Catatan terkunci selama diperiksa Sudin. Hari tanpa catatan tidak menghalangi pengajuan.'
        confirmLabel='Ya, ajukan'
        loadingText='Mengajukan…'
        loading={mAjukan.isPending}
        onConfirm={() => mAjukan.mutate()}
      />
    </>
  );
}
