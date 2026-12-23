'use client';

// DS9 Rekap Kasus Disiplin (staf/admin/pimpinan) dan daftar kasus sekolah (operator, DS8).

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  type Column,
  EmptyState,
  ErrorState,
  FilterChips,
  PageTitle,
  Pager,
  PersonCell,
  StatCard,
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { tgl, tglJam } from '@/lib/format';
import { disiplinListQuery, disiplinRingkasanQuery } from '../api/queries';
import { unduhRekap } from '../api/service';
import type { Disiplin } from '../api/types';
import { KELOMPOK, peranDari } from '../constants';
import { AksesTerbatas, PenandaTenggat } from './parts';

const TAHUN = new Date().getFullYear();

type Chip = 'semua' | 'perlu' | 'berjalan' | 'selesai';

export function DisiplinListView() {
  const router = useRouter();
  const { data: me } = useMe();
  const peran = peranDari(me?.role);
  const [chip, setChip] = React.useState<Chip>('semua');
  const [tenggat, setTenggat] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [unduh, setUnduh] = React.useState(false);

  const status = chip === 'semua' ? undefined : KELOMPOK[peran][chip].join(',');
  const list = useQuery({
    ...disiplinListQuery({ status, tenggat: tenggat || undefined, page, per_page: 20 }),
    enabled: !!me
  });
  const ringkasan = useQuery({ ...disiplinRingkasanQuery(), enabled: !!me });

  const per = ringkasan.data?.per_status ?? {};
  const hitung = (c: Exclude<Chip, 'semua'>) =>
    KELOMPOK[peran][c].reduce((n, s) => n + (per[s] ?? 0), 0);
  const total = Object.values(per).reduce((n, v) => n + (v ?? 0), 0);
  const dekat = ringkasan.data?.tenggat_dekat ?? [];
  const lewat = ringkasan.data?.tenggat_lewat ?? [];
  const lewat5 = ringkasan.data?.tenggat_lewat_5?.length ?? 0;
  // Jumlah per kelompok berasal dari semua kasus, jadi disembunyikan saat filter tenggat aktif.
  const adaJumlah = !!ringkasan.data && !tenggat;

  const columns: Column<Disiplin>[] = [
    {
      key: 'nomor',
      header: 'Nomor kasus',
      width: 160,
      cell: (r) => (
        <Link
          href={`/dashboard/disiplin/${r.id}`}
          data-row-link=''
          className='text-ink hover:text-action hover:underline'
        >
          {r.nomor}
        </Link>
      )
    },
    {
      key: 'pegawai',
      header: peran === 'pimpinan' ? 'Sekolah' : 'Pegawai · sekolah',
      width: 'flex',
      cell: (r) =>
        r.terkunci ? (
          <PersonCell
            name={r.sekolah?.nama ?? 'Laporan terlindungi'}
            sub='Detail & status terkunci · masukkan PIN'
          />
        ) : r.pendidik ? (
          <PersonCell name={r.pendidik.nama} sub={r.sekolah?.nama} />
        ) : (
          <PersonCell name={r.sekolah?.nama ?? '—'} sub={r.jenis_pelanggaran_label} />
        )
    },
    { key: 'tahap', header: 'Tahap', width: 230, cell: (r) => (r.terkunci ? 'Terkunci' : r.tahap) },
    {
      key: 'tenggat',
      header: 'Tenggat',
      width: 180,
      cell: (r) =>
        r.tenggat ? (
          <div className='flex flex-col items-start gap-1'>
            {tgl(r.tenggat)}
            <PenandaTenggat d={r} />
          </div>
        ) : (
          '—'
        )
    },
    {
      key: 'status',
      header: 'Status',
      width: 190,
      align: 'right',
      cell: (r) =>
        r.terkunci ? (
          <Badge tone='menunggu' icon={Lu.Lock}>
            Terkunci
          </Badge>
        ) : (
          <StatusBadge modul='disiplin' status={r.status} />
        )
    }
  ];

  const description =
    peran === 'operator'
      ? `Kasus dugaan pelanggaran · ${me?.sekolah_nama ?? ''} ${TAHUN}`
      : `Kasus dugaan pelanggaran · ${me?.sudin_nama?.replace(/^Sudin Pendidikan Wilayah [IV]+ /, '') ?? 'Semua wilayah'} ${TAHUN}`;

  const pg = list.data?.pagination;
  const rows = list.data?.data;

  return (
    <div className='flex w-full flex-col gap-5'>
      <PageTitle
        title='Sikap Disiplin'
        description={description}
        action={
          <>
            <AksesTerbatas />
            {peran === 'operator' ? (
              <Link href='/dashboard/disiplin/laporkan'>
                <TrButton icon={<Lu.Plus className='size-4' />}>
                  Laporkan dugaan pelanggaran
                </TrButton>
              </Link>
            ) : (
              <TrButton
                variant='secondary'
                loading={unduh}
                loadingText='Mengunduh…'
                icon={<Lu.Download className='size-4' />}
                onClick={async () => {
                  setUnduh(true);
                  try {
                    await unduhRekap();
                  } catch (e) {
                    toast.error('Rekap gagal diunduh', {
                      description: e instanceof ApiError ? e.message : undefined
                    });
                  } finally {
                    setUnduh(false);
                  }
                }}
              >
                Unduh rekap
              </TrButton>
            )}
          </>
        }
      />

      {peran !== 'operator' && (
        <div className='flex flex-col gap-4 md:flex-row'>
          <StatCard
            label='Perlu tindakan Sudin'
            value={
              <span className='text-st-tindakan-fg'>{ringkasan.data?.perlu_tindakan ?? '—'}</span>
            }
            hint='Verifikasi, pemeriksaan, rekomendasi'
          />
          <StatCard
            label='Menunggu keputusan'
            value={ringkasan.data?.menunggu_keputusan ?? '—'}
            hint='Di meja pimpinan'
          />
          <StatCard
            label='Tenggat ≤ 5 hari kerja'
            value={
              <span className='text-st-tindakan-fg'>{ringkasan.data ? dekat.length : '—'}</span>
            }
            hint={dekat.length ? 'Belum lewat, segera selesaikan' : 'Tidak ada'}
          />
          <StatCard
            label='Lewat tenggat'
            value={
              <span className='text-st-ditolak-fg'>{ringkasan.data ? lewat.length : '—'}</span>
            }
            hint={lewat.length ? `${lewat5} di antaranya lewat > 5 hari kerja` : 'Tidak ada'}
          />
        </div>
      )}

      {peran !== 'operator' && (
        <div className='flex w-full flex-wrap items-center gap-2'>
          <FilterChips<Chip>
            className='flex-1'
            value={chip}
            onChange={(v) => {
              setChip(v);
              setPage(1);
            }}
            options={[
              { value: 'semua', label: 'Semua', count: adaJumlah ? total : undefined },
              {
                value: 'perlu',
                label: 'Perlu tindakan',
                count: adaJumlah ? hitung('perlu') : undefined
              },
              {
                value: 'berjalan',
                label: 'Berjalan',
                count: adaJumlah ? hitung('berjalan') : undefined
              },
              {
                value: 'selesai',
                label: 'Selesai',
                count: adaJumlah ? hitung('selesai') : undefined
              }
            ]}
          />
          <div className='w-full sm:w-[230px]'>
            <TrSelect
              value={tenggat}
              onChange={(e) => {
                setTenggat(e.target.value);
                setPage(1);
              }}
              aria-label='Saring tenggat'
              className='border-line h-9 py-0 text-[13px] font-medium'
            >
              <option value=''>Tenggat: semua</option>
              <option value='dekat'>Sisa ≤ 5 hari kerja</option>
              <option value='lewat'>Lewat tenggat</option>
              <option value='lewat_5'>Lewat &gt; 5 hari kerja</option>
            </TrSelect>
          </div>
        </div>
      )}

      {list.isError ? (
        <div className='bg-surface border-line rounded-[16px] border'>
          <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
        </div>
      ) : (
        <div className='flex flex-col gap-3'>
          <TrTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            loading={list.isPending}
            empty={
              <EmptyState
                icon={<Lu.ShieldCheck className='size-5' />}
                title={
                  chip === 'semua' && !tenggat
                    ? 'Belum ada kasus'
                    : 'Tidak ada kasus di kelompok ini'
                }
                description={
                  peran === 'operator'
                    ? 'Laporan dugaan pelanggaran yang dikirim sekolah akan tampil di sini.'
                    : 'Kasus yang dilaporkan sekolah di wilayah Anda akan tampil di sini.'
                }
                action={
                  peran === 'operator' ? (
                    <TrButton
                      size='sm'
                      icon={<Lu.Plus className='size-3.5' />}
                      onClick={() => router.push('/dashboard/disiplin/laporkan')}
                    >
                      Laporkan dugaan pelanggaran
                    </TrButton>
                  ) : undefined
                }
              />
            }
          />
          {pg && rows && rows.length > 0 && (
            <div className='pl-1'>
              <Pager
                page={pg.page}
                maxPage={pg.max_page}
                total={pg.total}
                shown={rows.length}
                onPage={setPage}
                note={list.dataUpdatedAt ? `diperbarui ${tglJam(list.dataUpdatedAt)}` : undefined}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
