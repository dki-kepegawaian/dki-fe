'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { Badge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  Callout,
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  FilePicker,
  PageTitle,
  Pager,
  Panel,
  PanelTitle,
  PersonCell,
  ProgressPanel,
  RowLink,
  SkeletonRows,
  TrButton,
  TrCheckbox,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { selCsv } from '@/lib/csv';
import { tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import { kinerjaKeys, pegawaiQuery, penilaianListQuery, ringkasanQuery } from '../api/queries';
import { LOGBOOK_AKTIF } from '../api/logbook';
import { getPenilaianSemua, tetapkanFinal } from '../api/service';
import type { Pegawai, Penilaian } from '../api/types';
import { BukaKembaliButton } from './buka-kembali';
import {
  daftarPeriode,
  LihatButton,
  nilaiPredikat,
  PenilaianBadge,
  parsePeriode,
  periodeKey,
  periodeKoma,
  periodeLabel,
  periodeSekarang
} from './shared';

export function KinerjaView() {
  const { data: me, isLoading } = useMe();
  if (isLoading || !me) return null;
  if (me.role === 'operator_sekolah') return <PilihPegawai sekolah={me.sekolah_nama} />;
  return <AntreanTtd bisaFinal={me.role === 'staf_sudin'} />;
}

function LogbookButton() {
  const router = useRouter();
  return (
    <TrButton
      variant='secondary'
      icon={<Lu.CalendarDays className='size-4' />}
      onClick={() => router.push('/dashboard/kinerja-p3k/logbook')}
    >
      Logbook harian
    </TrButton>
  );
}

/* ---------------------------------------------------------------- KP1 · Operator */

function PilihPegawai({ sekolah }: { sekolah?: string }) {
  const router = useRouter();
  const [q, setQ] = useQueryStates(
    { periode: parseAsString, page: parseAsInteger.withDefault(1) },
    { shallow: true }
  );
  const periode = parsePeriode(q.periode) ?? periodeSekarang();
  const list = useQuery(pegawaiQuery({ ...periode, page: q.page }));
  const rows = list.data?.data;
  const belum = (rows ?? []).filter(
    (r) => !r.penilaian || (r.penilaian.status === 'draf' && !r.penilaian.di_sekolah_lain)
  ).length;
  const pk = periodeKey(periode);

  const href = (r: Pegawai) =>
    !r.penilaian
      ? `/dashboard/kinerja-p3k/nilai?pegawai=${r.pendidik.id}&periode=${pk}`
      : r.penilaian.status === 'draf'
        ? `/dashboard/kinerja-p3k/${r.penilaian.id}/nilai`
        : `/dashboard/kinerja-p3k/${r.penilaian.id}`;

  const columns: Column<Pegawai>[] = [
    {
      key: 'pegawai',
      header: 'Pegawai',
      width: 'flex',
      cell: (r) => (
        <PersonCell
          large
          name={r.pendidik.nama}
          sub={[
            r.pendidik.jabatan,
            r.penilaian?.di_sekolah_lain && `dinilai di ${r.penilaian.sekolah_nama}`,
            r.penilaian &&
              !r.penilaian.di_sekolah_lain &&
              r.sekolah &&
              r.sekolah.nama !== r.penilaian.sekolah_nama &&
              `sudah pindah ke ${r.sekolah.nama}`
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      )
    },
    {
      key: 'nilai',
      header: 'Nilai akhir',
      width: 90,
      cell: (r) =>
        r.penilaian && !r.penilaian.di_sekolah_lain && r.penilaian.status !== 'draf'
          ? nilaiPredikat(r.penilaian.nilai_akhir, r.penilaian.predikat)
          : '—'
    },
    {
      key: 'status',
      header: 'Status',
      width: 160,
      cell: (r) => <PenilaianBadge status={r.penilaian?.status} />
    },
    {
      key: 'aksi',
      header: '',
      width: 90,
      align: 'right',
      cell: (r) =>
        r.penilaian?.di_sekolah_lain ? (
          '—'
        ) : (
          <RowLink href={href(r)}>
            {!r.penilaian || r.penilaian.status === 'draf' ? 'Nilai' : 'Buka'}
          </RowLink>
        )
    }
  ];

  return (
    <>
      <PageTitle
        title='Nilai kinerja P3K Paruh Waktu'
        description={`${sekolah ?? ''} · ${list.data?.pagination.total ?? 0} pegawai`}
        action={
          <div className='flex flex-wrap gap-3'>
            {LOGBOOK_AKTIF && <LogbookButton />}
            <TrButton
              variant='secondary'
              icon={<Lu.Archive className='size-4' />}
              onClick={() => router.push('/dashboard/kinerja-p3k/arsip')}
            >
              Arsip Final
            </TrButton>
          </div>
        }
      />

      {belum > 0 && (
        <Callout
          tone='neutral'
          icon={<Lu.Clock3 className='size-5' />}
          title={`Nilai ${belum} pegawai pada ${periodeLabel(periode)}`}
          className='rounded-[14px] px-[18px]'
        >
          Dokumen masih perlu ditandatangani di Sudin setelah dibuat.
        </Callout>
      )}

      <Panel className='flex flex-col gap-4'>
        <PanelTitle>Periode penilaian</PanelTitle>
        <Field label='Periode' required className='max-w-[380px]'>
          <TrSelect value={pk} onChange={(e) => setQ({ periode: e.target.value, page: null })}>
            {daftarPeriode().map((p) => (
              <option key={periodeKey(p)} value={periodeKey(p)}>
                {periodeLabel(p)}
              </option>
            ))}
          </TrSelect>
        </Field>
      </Panel>

      <div className='flex w-full flex-col gap-3'>
        <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>
          Pegawai P3K Paruh Waktu
        </h2>
        {list.isError ? (
          <Panel>
            <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
          </Panel>
        ) : (
          <TrTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.pendidik.id}
            loading={list.isLoading}
            empty={
              <EmptyState
                icon={<Lu.Users className='size-5' />}
                title='Belum ada pegawai P3K Paruh Waktu'
                description='Pegawai berstatus PPPK Paruh Waktu di sekolah Anda akan muncul di sini.'
              />
            }
            footer={
              list.data && list.data.pagination.max_page > 1 ? (
                <Pager
                  page={q.page}
                  maxPage={list.data.pagination.max_page}
                  total={list.data.pagination.total}
                  shown={list.data.data.length}
                  onPage={(p) => setQ({ page: p })}
                />
              ) : undefined
            }
          />
        )}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- KP4 · Staf Sudin */

async function unduhRekap(periode: { tahun: number; semester: 1 | 2 }) {
  const semua = await getPenilaianSemua(periode);
  const lines = [
    ['Nomor', 'Pegawai', 'Jabatan', 'Sekolah', 'Periode', 'Nilai akhir', 'Predikat', 'Status'],
    ...semua.map((p) => [
      p.nomor,
      p.pendidik?.nama,
      p.pendidik?.jabatan,
      p.sekolah?.nama,
      p.periode,
      p.nilai_akhir ?? '',
      p.predikat,
      p.status
    ])
  ].map((r) => r.map(selCsv).join(','));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rekap-kinerja-p3k-${periode.tahun}-smt${periode.semester}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function AntreanTtd({ bisaFinal }: { bisaFinal: boolean }) {
  const periode = periodeSekarang();
  const [page, setPage] = React.useState(1);
  const list = useQuery(penilaianListQuery({ status: 'menunggu_ttd', page, per_page: 10 }));
  const ringkasan = useQuery(ringkasanQuery(periode));
  const [pilihId, setPilihId] = React.useState<string | null>(null);
  const [rekap, setRekap] = React.useState(false);
  const rows = list.data?.data ?? [];
  const pilih = rows.find((r) => r.id === pilihId) ?? rows[0];
  const total = list.data?.pagination.total ?? 0;

  return (
    <>
      <PageTitle
        title='Unggah dokumen bertanda tangan'
        description={`${total} dokumen menunggu dari semua periode`}
        action={
          <div className='flex flex-wrap gap-3'>
            {LOGBOOK_AKTIF && <LogbookButton />}
            <TrButton
              variant='secondary'
              loading={rekap}
              loadingText='Mengunduh…'
              icon={<Lu.Download className='size-4' />}
              onClick={async () => {
                setRekap(true);
                try {
                  await unduhRekap(periode);
                } catch (e) {
                  toast.error('Rekap gagal diunduh', {
                    description: e instanceof ApiError ? e.message : undefined
                  });
                } finally {
                  setRekap(false);
                }
              }}
            >
              Unduh rekap
            </TrButton>
          </div>
        }
      />
      <DetailLayout
        main={
          <>
            <div className='flex w-full flex-col gap-3'>
              <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>
                Antrean Menunggu TTD
              </h2>
              <Panel className='px-4 pt-3 pb-4'>
                {list.isError ? (
                  <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
                ) : (
                  <AntreanTable
                    rows={rows}
                    loading={list.isLoading}
                    pilihId={pilih?.id}
                    onPilih={setPilihId}
                  />
                )}
                {list.data && list.data.pagination.max_page > 1 && (
                  <div className='pt-3 pl-3'>
                    <Pager
                      page={page}
                      maxPage={list.data.pagination.max_page}
                      total={total}
                      shown={rows.length}
                      onPage={setPage}
                    />
                  </div>
                )}
              </Panel>
            </div>
            {pilih && <PanelFinal key={pilih.id} p={pilih} bisaFinal={bisaFinal} />}
          </>
        }
        aside={
          <>
            <ProgressPanel
              steps={[
                { label: 'Nilai diisi operator sekolah', state: 'done' },
                { label: 'Dokumen dibuat', state: 'done' },
                { label: 'Antar ke Sudin & TTD basah', note: 'Di luar sistem', state: 'done' },
                {
                  label: 'Unggah hasil pindai',
                  note: bisaFinal ? 'Anda' : 'Staf Sudin',
                  state: 'current'
                },
                { label: 'Final & diarsipkan', state: 'todo' }
              ]}
            />
            <Panel className='flex flex-col gap-4 p-5'>
              <PanelTitle sub={periodeLabel(periode)}>Ringkasan periode</PanelTitle>
              <dl className='flex flex-col gap-3'>
                {(
                  [
                    ['draf', 'Draf'],
                    ['menunggu_ttd', 'Menunggu TTD'],
                    ['final', 'Final']
                  ] as const
                ).map(([s, label]) => (
                  <div key={s} className='flex items-center justify-between gap-3'>
                    <dt>
                      <Badge tone={s === 'draf' ? 'draf' : s === 'final' ? 'selesai' : 'menunggu'}>
                        {label}
                      </Badge>
                    </dt>
                    <dd className='text-ink text-[13px] font-medium'>
                      {ringkasan.data ? `${ringkasan.data[s] ?? 0} dokumen` : '…'}
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </>
        }
      />
    </>
  );
}

function AntreanTable({
  rows,
  loading,
  pilihId,
  onPilih
}: {
  rows: Penilaian[];
  loading: boolean;
  pilihId?: string;
  onPilih: (id: string) => void;
}) {
  const head = 'text-ink-2 text-xs leading-[1.4] font-medium';
  return (
    <div className='w-full overflow-x-auto'>
      <div className='flex min-w-[640px] flex-col' role='table'>
        <div className='bg-sunken flex items-center rounded-[10px] px-3 py-2.5' role='row'>
          <div className={cn(head, 'w-[171px] shrink-0')}>Sekolah</div>
          <div className={cn(head, 'w-[153px] shrink-0')}>Pegawai</div>
          <div className={cn(head, 'w-[140px] shrink-0')}>Periode</div>
          <div className={cn(head, 'flex-1')}>Status</div>
        </div>
        {loading ? (
          <SkeletonRows columns={4} rows={3} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Lu.FileCheck className='size-5' />}
            title='Tidak ada dokumen menunggu TTD'
            description='Dokumen penilaian yang dibuat operator sekolah akan muncul di sini.'
          />
        ) : (
          rows.map((r) => {
            const aktif = r.id === pilihId;
            return (
              <div
                key={r.id}
                role='row'
                className={cn(
                  'border-line flex items-center border-t p-3 first-of-type:border-t-0',
                  aktif && 'bg-selected rounded-[10px] border-transparent'
                )}
              >
                <div className='w-[171px] shrink-0 pr-3'>
                  <PersonCell large name={r.sekolah?.nama} sub={r.sekolah?.kecamatan} />
                </div>
                <div className='w-[153px] shrink-0 pr-3'>
                  <PersonCell large name={r.pendidik?.nama} sub={r.pendidik?.jabatan} />
                </div>
                <div className='flex w-[140px] shrink-0 flex-col gap-0.5 pr-3 leading-[1.4]'>
                  <span className='text-ink text-[13px]'>
                    Semester {r.semester} {r.tahun}
                  </span>
                  <span className='text-ink-2 text-xs'>Dibuat {tgl(r.dokumen_dibuat_at)}</span>
                </div>
                <div className='flex flex-1 items-center gap-3'>
                  <PenilaianBadge status={r.status} />
                  <div className='flex-1' />
                  {aktif ? (
                    <span className='text-action inline-flex items-center gap-1.5 px-3 text-sm font-medium'>
                      <Lu.Check className='size-4' />
                      Dipilih
                    </span>
                  ) : (
                    <TrButton variant='secondary' onClick={() => onPilih(r.id)}>
                      Pilih
                    </TrButton>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function PanelFinal({ p, bisaFinal }: { p: Penilaian; bisaFinal: boolean }) {
  const qc = useQueryClient();
  const [berkas, setBerkas] = React.useState<File | null>(null);
  const [ttdJelas, setTtdJelas] = React.useState(false);
  const [dataSesuai, setDataSesuai] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const [error, setError] = React.useState('');
  const nama = p.pendidik?.nama ?? '';
  const periode = { tahun: p.tahun, semester: p.semester };

  const m = useMutation({
    mutationFn: () => tetapkanFinal(p.id, berkas!, ttdJelas, dataSesuai),
    onSuccess: (r) => {
      setConfirm(false);
      qc.invalidateQueries({ queryKey: kinerjaKeys.all });
      toast.success('Dokumen ditetapkan Final', {
        description: `${r.nomor} · ${r.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => {
      setConfirm(false);
      toast.error('Dokumen gagal ditetapkan Final', {
        description: e instanceof ApiError ? e.message : undefined
      });
    }
  });

  const pickBerkas = (f: File | null) => {
    setBerkas(f);
    setError(f && f.size > 10 * 1024 * 1024 ? 'Ukuran berkas lebih dari 10 MB.' : '');
  };
  const siap = !!berkas && !error && ttdJelas && dataSesuai;

  return (
    <Panel className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-start gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <h2 className='text-ink text-base font-semibold'>
            {nama} · {p.sekolah?.nama}
          </h2>
          <p className='text-ink-2 text-[13px]'>
            {p.pendidik?.jabatan} · {periodeKoma(periode)} · nilai akhir{' '}
            {nilaiPredikat(p.nilai_akhir, p.predikat)}
          </p>
        </div>
        {p.dokumen_sistem && (
          <LihatButton url={p.dokumen_sistem.url}>Lihat dokumen sistem</LihatButton>
        )}
      </div>

      <Callout
        tone='info'
        icon={<Lu.Send className='size-[18px]' />}
        title='Tanda tangan basah sudah dilakukan di luar sistem'
      >
        Dokumen dibuat operator {tgl(p.dokumen_dibuat_at)}. Periksa hasil pindai sebelum menetapkan
        Final.
      </Callout>

      {bisaFinal ? (
        <>
          <Field label='Hasil pindai dokumen bertanda tangan' required error={error}>
            <FilePicker file={berkas} onChange={pickBerkas} invalid={!!error} />
          </Field>
          <div className='flex flex-col gap-2'>
            <TrCheckbox
              checked={ttdJelas}
              onChange={setTtdJelas}
              label='Tanda tangan dan stempel Pejabat Penilai terlihat jelas'
            />
            <TrCheckbox
              checked={dataSesuai}
              onChange={setDataSesuai}
              label='Nama pegawai, periode, dan nilai sama dengan dokumen sistem'
            />
          </div>
          <div className='flex flex-wrap gap-3'>
            <TrButton
              icon={<Lu.Archive className='size-4' />}
              disabled={!siap}
              onClick={() => setConfirm(true)}
            >
              Tetapkan Final & arsipkan
            </TrButton>
            <BukaKembaliButton p={p} />
          </div>
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            title='Tetapkan dokumen kinerja Final?'
            items={[
              { label: 'Pegawai', value: `${nama} · ${p.pendidik?.jabatan ?? ''}` },
              { label: 'Sekolah', value: p.sekolah?.nama },
              { label: 'Periode', value: periodeKoma(periode) },
              { label: 'Nilai akhir', value: nilaiPredikat(p.nilai_akhir, p.predikat) }
            ]}
            consequence='Dokumen terkunci sebagai Final dan operator sekolah dapat mengunduhnya. Dokumen Final tidak dapat diubah.'
            confirmLabel='Ya, tetapkan Final'
            loadingText='Menyimpan…'
            loading={m.isPending}
            onConfirm={() => m.mutate()}
          />
        </>
      ) : (
        <Field>
          <p className='text-ink-2 text-[13px]'>
            Staf Sudin mengunggah hasil pindai dan menetapkan dokumen ini Final.
          </p>
        </Field>
      )}
    </Panel>
  );
}
