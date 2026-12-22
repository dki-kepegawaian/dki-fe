'use client';

// N1 (staf/pimpinan/admin) dan H2 (operator) — Figma 486:26770 / 486:27449, mobile MN1 / MH2.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import {
  EmptyState,
  ErrorState,
  PageTitle,
  Panel,
  Skeleton,
  TrButton
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { apiOpen } from '@/lib/api';
import { hariTgl, jam } from '@/lib/format';
import { cn } from '@/lib/utils';
import { notifikasiKeys, notifikasiListQuery } from '../api/queries';
import { bacaNotifikasi, bacaSemuaNotifikasi } from '../api/service';
import type { Notifikasi } from '../api/types';
import {
  GRUP_LABEL,
  type Grup,
  NADA,
  grupNotif,
  modulLabel,
  nadaNotif,
  perluTindakan,
  selisihHari,
  tautanKeRute
} from '../utils';

const LANGKAH = 20;
type Filter = 'semua' | 'belum' | 'tindakan';

const fmtTgl = (iso: string, weekday: 'short' | 'long') =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday,
    day: 'numeric',
    month: 'short'
  })
    .format(new Date(iso))
    .replace('.', '');

/** Waktu di baris: jam untuk hari ini/kemarin, "Sab, 24 Okt" untuk yang lebih lama. */
function waktu(iso: string, weekday: 'short' | 'long') {
  return selisihHari(iso) <= 1 ? jam(iso) : fmtTgl(iso, weekday);
}

export function NotifikasiView() {
  const { data: me } = useMe();
  const operator = me?.role === 'operator_sekolah';
  const router = useRouter();
  const qc = useQueryClient();
  const [perPage, setPerPage] = React.useState(LANGKAH);
  const [filter, setFilter] = React.useState<Filter>('semua');

  const list = useQuery({
    ...notifikasiListQuery({
      per_page: perPage,
      belum_dibaca: filter === 'belum' ? 1 : undefined
    }),
    placeholderData: (prev) => prev
  });
  // Panel "Belum dibaca" (staf): rekap per modul dari notifikasi yang belum dibaca.
  const unread = useQuery({
    ...notifikasiListQuery({ per_page: 1000, belum_dibaca: 1 }),
    enabled: !operator && !!me
  });

  const belum = list.data?.belum_dibaca ?? 0;

  const baca = useMutation({
    mutationFn: bacaNotifikasi,
    onSettled: () => qc.invalidateQueries({ queryKey: notifikasiKeys.all })
  });
  const bacaSemua = useMutation({
    mutationFn: bacaSemuaNotifikasi,
    onSuccess: () => {
      toast.success('Semua notifikasi ditandai dibaca');
      return qc.invalidateQueries({ queryKey: notifikasiKeys.all });
    },
    onError: (e) => toast.error('Gagal menandai notifikasi', { description: e.message })
  });

  const buka = (n: Notifikasi) => {
    if (!n.dibaca_at) baca.mutate(n.id);
    if (n.tautan.startsWith('/api/')) {
      apiOpen(n.tautan).catch((e: Error) =>
        toast.error('Gagal membuka berkas', { description: e.message })
      );
      return;
    }
    const rute = tautanKeRute(n.tautan);
    if (rute) router.push(rute);
  };

  const rows = React.useMemo(() => {
    const all = list.data?.data ?? [];
    return filter === 'tindakan' ? all.filter(perluTindakan) : all;
  }, [list.data, filter]);

  const groups = React.useMemo(() => {
    const m = new Map<Grup, Notifikasi[]>();
    for (const n of rows) {
      const g = grupNotif(n.created_at);
      m.set(g, [...(m.get(g) ?? []), n]);
    }
    return [...m.entries()];
  }, [rows]);

  const total = list.data?.pagination.total ?? 0;
  const shown = list.data?.data.length ?? 0;

  const description = operator
    ? `${me?.sekolah_nama ?? ''} · ${belum} belum dibaca`
    : `${belum} belum dibaca · disimpan 30 hari`;

  const grupLabel = (g: Grup, sample: Notifikasi) => {
    if (!operator || (g !== 'hari_ini' && g !== 'kemarin')) return GRUP_LABEL[g];
    return `${GRUP_LABEL[g]} · ${hariTgl(sample.created_at)}`;
  };

  const daftar = (
    <Panel className={cn('flex w-full flex-col p-2', operator && 'px-4 pb-4')}>
      {list.isPending ? (
        <div className='flex flex-col gap-5 p-4' role='status' aria-label='Memuat'>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className='flex items-center gap-3.5'>
              <Skeleton className='size-9' />
              <div className='flex flex-1 flex-col gap-2'>
                <Skeleton className='h-2.5 w-3/4' />
                <Skeleton className='h-2 w-16' />
              </div>
            </div>
          ))}
        </div>
      ) : list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Lu.BellOff className='size-5' />}
          title={filter === 'semua' ? 'Belum ada notifikasi' : 'Tidak ada notifikasi di sini'}
          description={
            filter === 'semua'
              ? 'Kabar pengajuan, tenggat, dan keputusan akan muncul di sini.'
              : 'Semua notifikasi sudah ditangani. Pilih "Semua" untuk melihat riwayat.'
          }
        />
      ) : (
        groups.map(([g, items], gi) => (
          <section key={g} className='flex flex-col'>
            <h2
              className={cn(
                'text-ink-2 px-4 pb-2 text-[13px] leading-[1.4] font-semibold',
                gi === 0 ? 'pt-3' : 'pt-5',
                operator && 'border-line border-b px-0'
              )}
            >
              {grupLabel(g, items[0])}
            </h2>
            {items.map((n, i) => (
              <NotifRow
                key={n.id}
                n={n}
                operator={operator}
                first={i === 0}
                onOpen={() => buka(n)}
              />
            ))}
          </section>
        ))
      )}
    </Panel>
  );

  return (
    <>
      <PageTitle
        title='Notifikasi'
        description={description}
        action={
          <TrButton
            variant='secondary'
            icon={<Lu.Check className='size-4' />}
            disabled={belum === 0}
            loading={bacaSemua.isPending}
            loadingText='Menandai…'
            onClick={() => bacaSemua.mutate()}
          >
            Tandai semua dibaca
          </TrButton>
        }
      />

      {operator && (
        <div className='flex flex-wrap items-center gap-2' role='tablist'>
          {(
            [
              ['semua', 'Semua'],
              ['belum', `Belum dibaca (${belum})`],
              ['tindakan', 'Perlu tindakan']
            ] as [Filter, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              type='button'
              role='tab'
              aria-selected={filter === v}
              onClick={() => setFilter(v)}
              className={cn(
                'cursor-pointer rounded-full border px-3.5 py-2 text-[13px] leading-[1.4] font-medium transition-colors',
                filter === v
                  ? 'border-action bg-selected text-ink'
                  : 'border-line bg-surface text-ink hover:bg-sunken'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className='flex w-full flex-col items-start gap-4 xl:flex-row'>
        <div className='flex w-full min-w-0 flex-1 flex-col gap-4'>
          {daftar}
          {(operator || shown < total) && shown > 0 && (
            <div className='flex w-full items-center gap-3'>
              <p className='text-ink-2 flex-1 text-xs leading-[1.4]'>
                Menampilkan {shown} dari {total} notifikasi
              </p>
              {shown < total && (
                <TrButton
                  variant='secondary'
                  loading={list.isFetching}
                  loadingText='Memuat…'
                  onClick={() => setPerPage((p) => p + LANGKAH)}
                >
                  Muat lebih lama
                </TrButton>
              )}
            </div>
          )}
        </div>
        {!operator && (
          <aside className='w-full shrink-0 xl:w-[340px]'>
            <BelumDibacaPanel
              items={unread.data?.data}
              loading={unread.isPending}
              wilayah={me?.sudin_nama}
            />
          </aside>
        )}
      </div>
    </>
  );
}

function NotifRow({
  n,
  operator,
  first,
  onOpen
}: {
  n: Notifikasi;
  operator: boolean;
  first: boolean;
  onOpen: () => void;
}) {
  const unread = !n.dibaca_at;
  const { cls, Icon } = NADA[nadaNotif(n)];
  const meta = operator
    ? `${waktu(n.created_at, 'long')} · ${modulLabel(n.tautan)}`
    : waktu(n.created_at, 'short');
  return (
    <div
      className={cn(
        'flex w-full items-center gap-3.5 py-3.5',
        operator ? 'items-start pr-1' : 'px-4',
        !first && !operator && 'border-line border-t',
        operator && 'border-line border-b last:border-b-0'
      )}
    >
      <span
        className={cn('size-2 shrink-0 rounded-full', operator && 'mt-3.5', unread && 'bg-action')}
      >
        <span className='sr-only'>{unread ? 'Belum dibaca' : ''}</span>
      </span>
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', cls)}>
        <Icon className='size-[18px]' />
      </span>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
        {operator ? (
          <>
            <p className='text-ink text-sm font-semibold'>{n.judul}</p>
            {n.pesan && <p className='text-ink-2 text-[13px]'>{n.pesan}</p>}
          </>
        ) : (
          <p className={cn('text-ink text-sm', unread ? 'font-medium' : 'font-normal')}>
            {n.pesan || n.judul}
          </p>
        )}
        <p className='text-ink-2 text-xs'>{meta}</p>
      </div>
      {n.tautan && (
        <button
          type='button'
          onClick={onOpen}
          className='text-action inline-flex shrink-0 cursor-pointer items-center gap-1 px-1 py-1.5 text-[13px] leading-[1.4] font-medium whitespace-nowrap hover:underline'
        >
          Buka
          <Lu.ChevronRight className='size-3.5' />
        </button>
      )}
    </div>
  );
}

function BelumDibacaPanel({
  items,
  loading,
  wilayah
}: {
  items?: Notifikasi[];
  loading: boolean;
  wilayah?: string;
}) {
  const rekap = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const n of items ?? []) {
      const k = modulLabel(n.tautan);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);

  return (
    <Panel className='flex flex-col gap-3.5'>
      <h2 className='text-ink text-base leading-[1.4] font-semibold'>Belum dibaca</h2>
      {loading ? (
        <Skeleton className='h-2.5 w-2/3' />
      ) : rekap.length === 0 ? (
        <p className='text-ink-2 text-sm leading-[1.4]'>Semua notifikasi sudah dibaca.</p>
      ) : (
        rekap.map(([label, count]) => (
          <div key={label} className='text-ink flex items-center gap-2 text-sm leading-[1.4]'>
            <p className='flex-1'>{label}</p>
            <p className='font-semibold'>{count}</p>
          </div>
        ))
      )}
      <div className='bg-line h-px w-full' />
      <p className='text-ink-2 text-xs leading-[1.4]'>
        {/* Kalimat "Salinan juga dikirim ke email dinas" di Figma dihilangkan: backend tidak mengirim email. */}
        {wilayah
          ? `Notifikasi dikirim sesuai mandat wilayah ${wilayah}.`
          : 'Notifikasi dikirim sesuai mandat akun Anda.'}
      </p>
    </Panel>
  );
}
