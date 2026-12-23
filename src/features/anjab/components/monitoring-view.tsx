'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  type Column,
  EmptyState,
  ErrorState,
  Field,
  PageTitle,
  Panel,
  PersonCell,
  RowLink,
  SkeletonRows,
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { angka, tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import { monitoringQuery } from '../api/queries';
import { downloadLaporanPdf, downloadMonitoringExcel } from '../api/service';
import type { Monitoring, Periode, Rekomendasi } from '../api/types';
import { PeriodeSwitcher } from './periode-switcher';
import { LinkButton, usePeriodeAktif } from './shared';

/** A6 · Monitoring & Rekomendasi Pemerataan (Staf Sudin, Pimpinan, Admin). */
export function MonitoringView() {
  const { data: me } = useMe();
  const { list, items, aktif, saatIni, setPeriodeId } = usePeriodeAktif();
  const mon = useQuery({
    ...monitoringQuery(aktif?.id ?? ''),
    enabled: !!aktif && me?.role !== 'operator_sekolah'
  });

  if (me?.role === 'operator_sekolah')
    return (
      <TrPage crumb='Analisis Jabatan'>
        <Panel>
          <EmptyState
            icon={<Lu.Lock className='size-5' />}
            title='Halaman ini untuk Sudin'
            description='Monitoring dan rekomendasi pemerataan hanya dapat dibuka Staf Sudin dan Pimpinan.'
            action={<LinkButton href='/dashboard/anjab'>Kembali ke Analisis Jabatan</LinkButton>}
          />
        </Panel>
      </TrPage>
    );

  const err = list.error || mon.error;
  return (
    <TrPage crumb='Analisis Jabatan'>
      {list.isLoading || (aktif && mon.isLoading) ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : err ? (
        <Panel>
          <ErrorState
            message={err instanceof ApiError ? err.message : undefined}
            onRetry={() => {
              void list.refetch();
              void mon.refetch();
            }}
          />
        </Panel>
      ) : !aktif || !saatIni || !mon.data ? (
        <>
          <PageTitle title='Rekomendasi pemerataan guru' />
          <Panel>
            <EmptyState
              icon={<Lu.ChartColumn className='size-5' />}
              title='Belum ada periode Anjab'
              description='Rekomendasi muncul setelah hasil Anjab sekolah ditetapkan.'
            />
          </Panel>
        </>
      ) : (
        <MonitoringBody
          data={mon.data}
          periode={aktif}
          periodeList={items}
          saatIni={saatIni}
          onPeriode={setPeriodeId}
          updatedAt={mon.dataUpdatedAt}
        />
      )}
    </TrPage>
  );
}

function MonitoringBody({
  data,
  periode,
  periodeList,
  saatIni,
  onPeriode,
  updatedAt
}: {
  data: Monitoring;
  periode: Periode;
  periodeList: Periode[];
  saatIni: Periode;
  onPeriode: (id: string) => void;
  updatedAt: number;
}) {
  const [mapel, setMapel] = React.useState('');
  const [jenjang, setJenjang] = React.useState('');
  const [sekolahId, setSekolahId] = React.useState('');
  const hapusFilter = () => {
    setMapel('');
    setJenjang('');
    setSekolahId('');
  };
  const ta = data.tahun_ajaran;

  const excel = useMutation({
    mutationFn: () => downloadMonitoringExcel(data.periode_id, ta),
    onError: (e) => toast.error('Gagal mengunduh Excel', { description: e.message })
  });
  const pdf = useMutation({
    mutationFn: () => downloadLaporanPdf(data.periode_id, ta),
    onError: (e) => toast.error('Gagal mengunduh laporan', { description: e.message })
  });

  const mapelOpsi = React.useMemo(
    () =>
      [...new Set(data.rekomendasi.map((r) => r.mapel))].sort((a, b) => a.localeCompare(b, 'id')),
    [data.rekomendasi]
  );
  const jenjangSekolah = React.useMemo(
    () => new Map(data.sekolah.map((s) => [s.sekolah.id, s.sekolah.jenjang])),
    [data.sekolah]
  );
  const jenjangOpsi = [...new Set(jenjangSekolah.values())].filter(Boolean).sort();
  // Hanya sekolah yang muncul di rekomendasi, sesuai jenjang terpilih.
  const sekolahOpsi = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const r of data.rekomendasi)
      for (const s of [r.dari, r.ke])
        if (!jenjang || jenjangSekolah.get(s.sekolah_id) === jenjang) m.set(s.sekolah_id, s.nama);
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'id'));
  }, [data.rekomendasi, jenjang, jenjangSekolah]);
  const adaFilter = !!(mapel || jenjang || sekolahId);
  const rows = data.rekomendasi.filter(
    (r) =>
      (!mapel || r.mapel === mapel) &&
      (!jenjang || [r.dari, r.ke].some((s) => jenjangSekolah.get(s.sekolah_id) === jenjang)) &&
      (!sekolahId || r.dari.sekolah_id === sekolahId || r.ke.sekolah_id === sekolahId)
  );
  // Rekomendasi menyebut sekolah_id; tautan memakai id data Anjab sekolah tujuan.
  const anjabId = React.useMemo(
    () => new Map(data.sekolah.map((s) => [s.sekolah.id, s.anjab_sekolah_id])),
    [data.sekolah]
  );
  const belum = data.total_sekolah - data.sekolah_ditetapkan;

  const columns: Column<Rekomendasi>[] = [
    { key: 'mapel', header: 'Mapel', width: 170, cell: (r) => r.mapel },
    {
      key: 'dari',
      header: 'Guru lebih di',
      width: 'flex',
      cell: (r) => (
        <PersonCell
          large
          name={r.dari.nama}
          sub={`Lebih ${r.dari.jumlah}${r.dari.kecamatan ? ` · ${r.dari.kecamatan}` : ''}`}
        />
      )
    },
    {
      key: 'ke',
      header: 'Kurang di',
      width: 'flex',
      cell: (r) => (
        <PersonCell
          large
          name={r.ke.nama}
          sub={`Kurang ${r.ke.jumlah}${r.ke.kecamatan ? ` · ${r.ke.kecamatan}` : ''}`}
        />
      )
    },
    {
      key: 'jumlah',
      header: 'Jumlah · jarak',
      width: 200,
      cell: (r) => (
        <PersonCell
          large
          name={`${r.jumlah} guru`}
          sub={r.kecamatan_sama ? 'Kecamatan sama' : 'Beda kecamatan'}
        />
      )
    },
    {
      key: 'aksi',
      header: '',
      width: 80,
      align: 'right',
      cell: (r) => {
        const id = anjabId.get(r.ke.sekolah_id);
        return id ? <RowLink href={`/dashboard/anjab/sekolah/${id}`}>Buka</RowLink> : null;
      }
    }
  ];

  return (
    <>
      <PageTitle
        back={{
          href: `/dashboard/anjab?periode=${periode.id}`,
          label: 'Kembali ke Analisis Jabatan'
        }}
        title='Rekomendasi pemerataan guru'
        description={`Data per ${tgl(updatedAt)}`}
        action={
          <>
            <TrButton
              variant='ghost'
              icon={<Lu.Download className='size-4' />}
              loading={excel.isPending}
              loadingText='Mengunduh…'
              onClick={() => excel.mutate()}
            >
              Unduh Excel
            </TrButton>
            <TrButton
              icon={<Lu.Download className='size-4' />}
              loading={pdf.isPending}
              loadingText='Mengunduh…'
              onClick={() => pdf.mutate()}
            >
              Unduh laporan Anjab (PDF)
            </TrButton>
          </>
        }
      />

      <PeriodeSwitcher
        items={periodeList}
        aktif={periode}
        saatIni={saatIni}
        onChange={(id) => {
          hapusFilter();
          onPeriode(id);
        }}
      />

      <Panel className='flex flex-col overflow-hidden p-0 md:flex-row'>
        <div className='bg-canvas relative flex min-h-[160px] items-center justify-center md:w-[300px] md:shrink-0'>
          <Image
            src='/teralur/ilustrasi-anjab.svg'
            alt=''
            width={240}
            height={160}
            className='h-[150px] w-auto'
            priority
          />
        </div>
        <div className='flex flex-1 flex-col gap-4 p-6'>
          <div className='flex flex-wrap items-center gap-3'>
            <h2 className='text-ink flex-1 text-lg font-semibold'>Periode {ta}</h2>
            <span className='text-ink-2 text-[13px] font-medium'>
              {belum > 0 ? `${belum} sekolah belum ditetapkan` : 'Semua sekolah sudah ditetapkan'}
            </span>
          </div>
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
            <Tile
              value={`${angka(data.sekolah_ditetapkan)} / ${angka(data.total_sekolah)}`}
              label='Sekolah Ditetapkan'
              className='bg-st-selesai-bg text-st-selesai-fg'
            />
            <Tile
              value={angka(data.kekurangan_guru)}
              label='Kekurangan guru'
              className='bg-st-tindakan-bg text-st-tindakan-fg'
            />
            <Tile
              value={angka(data.kelebihan_guru)}
              label='Kelebihan guru'
              className='bg-sunken text-ink'
            />
          </div>
        </div>
      </Panel>

      <div className='flex w-full flex-wrap items-end gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <h2 className='text-ink text-lg leading-[1.4] font-semibold'>
            Pasangan guru lebih dan kurang
          </h2>
          <p className='text-ink-2 text-[13px]'>
            Dipasangkan menurut mapel dan jarak. Mutasi tetap diproses di luar sistem.
          </p>
        </div>
        <Field label='Jenjang' className='w-full sm:w-[160px]'>
          <TrSelect
            value={jenjang}
            onChange={(e) => {
              setJenjang(e.target.value);
              setSekolahId('');
            }}
          >
            <option value=''>Semua jenjang</option>
            {jenjangOpsi.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </TrSelect>
        </Field>
        <Field label='Sekolah' className='w-full sm:w-[220px]'>
          <TrSelect value={sekolahId} onChange={(e) => setSekolahId(e.target.value)}>
            <option value=''>Semua sekolah</option>
            {sekolahOpsi.map(([id, nama]) => (
              <option key={id} value={id}>
                {nama}
              </option>
            ))}
          </TrSelect>
        </Field>
        <Field label='Mapel' className='w-full sm:w-[200px]'>
          <TrSelect value={mapel} onChange={(e) => setMapel(e.target.value)}>
            <option value=''>Semua mapel</option>
            {mapelOpsi.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </TrSelect>
        </Field>
        {adaFilter && (
          <TrButton variant='ghost' onClick={hapusFilter}>
            Hapus filter
          </TrButton>
        )}
      </div>

      <TrTable
        columns={columns}
        rows={rows}
        rowKey={(r, i) => `${r.mapel}-${r.dari.sekolah_id}-${r.ke.sekolah_id}-${i}`}
        empty={
          <EmptyState
            icon={<Lu.ArrowLeftRight className='size-5' />}
            title={adaFilter ? 'Tidak ada pasangan yang cocok' : 'Belum ada pasangan guru'}
            description={
              adaFilter
                ? 'Ubah atau hapus filter.'
                : data.sekolah_ditetapkan === 0
                  ? 'Rekomendasi muncul setelah hasil Anjab sekolah ditetapkan.'
                  : 'Tidak ada mapel yang kelebihan di satu sekolah dan kekurangan di sekolah lain.'
            }
          />
        }
      />
    </>
  );
}

function Tile({ value, label, className }: { value: string; label: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-[14px] px-4 py-3.5', className)}>
      <p className='text-xl leading-[1.25] font-semibold'>{value}</p>
      <p className='text-[13px] leading-[1.4]'>{label}</p>
    </div>
  );
}
