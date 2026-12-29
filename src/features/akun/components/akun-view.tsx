'use client';

// Kelola akun (admin & staf Sudin; tanpa frame Figma, gaya G01 Data Pendidik).

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { initials } from '@/components/teralur/app-shell';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { Badge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  type Column,
  EmptyState,
  ErrorState,
  FilterChips,
  PageTitle,
  Pager,
  PersonCell,
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { ROLE_LABEL } from '@/config/nav-config';
import { useMe } from '@/features/auth/api/queries';
import { nip } from '@/lib/format';
import { akunCountsQuery, akunKeys, akunListQuery } from '../api/queries';
import { nonaktifkanAkun } from '../api/service';
import type { Akun } from '../api/types';
import {
  AkunFormDialog,
  OperatorMassalDialog,
  ResetPasswordDialog,
  peranDikelola
} from './akun-dialogs';

const PER_PAGE = 20;

export function AkunView() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [f, setF] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      role: parseAsString.withDefault(''),
      aktif: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const [q, setQ] = React.useState(f.search);
  const [prev, setPrev] = React.useState(f.search);
  if (f.search !== prev) {
    setPrev(f.search);
    setQ(f.search);
  }
  React.useEffect(() => {
    if (q === f.search) return;
    const t = setTimeout(() => setF({ search: q || null, page: null }), 350);
    return () => clearTimeout(t);
  }, [q, f.search, setF]);

  const roles = peranDikelola(me?.role);
  const base = { search: f.search || undefined, aktif: f.aktif || undefined };
  const list = useQuery({
    ...akunListQuery({
      ...base,
      role: f.role || undefined,
      page: f.page,
      per_page: PER_PAGE
    }),
    enabled: !!me,
    placeholderData: keepPreviousData
  });
  const counts = useQuery({
    ...akunCountsQuery(base, roles),
    enabled: !!me,
    placeholderData: keepPreviousData
  });

  const [form, setForm] = React.useState<{ open: boolean; akun: Akun | null }>({
    open: false,
    akun: null
  });
  const [massal, setMassal] = React.useState(false);
  const [reset, setReset] = React.useState<Akun | null>(null);
  const [nonaktif, setNonaktif] = React.useState<Akun | null>(null);

  const matikan = useMutation({
    mutationFn: (a: Akun) => nonaktifkanAkun(a.id),
    onSuccess: (_, a) => {
      toast.success('Akun dinonaktifkan', {
        description: `${a.name} · ${ROLE_LABEL[a.role]}`
      });
      setNonaktif(null);
      qc.invalidateQueries({ queryKey: akunKeys.all });
    },
    onError: (e) => toast.error('Gagal menonaktifkan akun', { description: e.message })
  });

  const bisaKelola = (a: Akun) => roles.includes(a.role) && a.id !== me?.id;

  const chips = [
    { value: '', label: 'Semua', count: counts.data?.semua },
    ...roles.map((r) => ({
      value: r as string,
      label: ROLE_LABEL[r],
      count: counts.data?.[r]
    }))
  ];

  const columns: Column<Akun>[] = [
    {
      key: 'akun',
      header: 'Akun',
      width: 300,
      cell: (a) => (
        <div className='flex items-center gap-3'>
          <span className='bg-sunken text-ink-2 flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold'>
            {initials(a.name)}
          </span>
          <PersonCell large name={a.name} sub={[a.username, a.email].filter(Boolean).join(' · ')} />
        </div>
      )
    },
    {
      key: 'peran',
      header: 'Peran',
      width: 160,
      cell: (a) => (
        <div className='flex flex-col items-start gap-1 leading-[1.4]'>
          <span className='bg-sunken text-ink rounded-[6px] px-1.5 py-0.5 text-xs font-medium'>
            {ROLE_LABEL[a.role]}
          </span>
          {a.nip && <span className='text-ink-2 text-xs'>NIP {nip(a.nip)}</span>}
        </div>
      )
    },
    {
      key: 'lingkup',
      header: 'Lingkup kerja',
      width: 'flex',
      cell: (a) =>
        a.sekolah_nama ? (
          <PersonCell name={a.sekolah_nama} sub='Sekolah' />
        ) : a.sudin_nama ? (
          <PersonCell name={`Sudin ${a.sudin_nama}`} sub='Wilayah' />
        ) : (
          <PersonCell name='Jakarta Barat' />
        )
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      cell: (a) =>
        a.is_aktif ? <Badge tone='selesai'>Aktif</Badge> : <Badge tone='draf'>Nonaktif</Badge>
    },
    {
      key: 'aksi',
      header: '',
      width: 100,
      align: 'right',
      cell: (a) =>
        bisaKelola(a) ? (
          <DropdownMenu>
            <DropdownMenuTrigger className='text-action inline-flex cursor-pointer items-center gap-1 px-1 py-1.5 text-[13px] font-medium outline-none hover:underline'>
              Kelola
              <Lu.ChevronDown className='size-3.5' />
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-52'>
              <DropdownMenuItem onClick={() => setForm({ open: true, akun: a })}>
                <Lu.Pencil className='size-4' />
                Ubah akun
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setReset(a)}>
                <Lu.KeyRound className='size-4' />
                Atur ulang kata sandi
              </DropdownMenuItem>
              {a.is_aktif && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant='destructive' onClick={() => setNonaktif(a)}>
                    <Lu.UserX className='size-4' />
                    Nonaktifkan
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className='text-ink-3 text-xs'>{a.id === me?.id ? 'Akun Anda' : '—'}</span>
        )
    }
  ];

  const berfilter = !!(f.search || f.role || f.aktif);

  return (
    <>
      <PageTitle
        title='Kelola akun'
        description={`Akun pengguna Teralur · ${me?.role === 'admin' ? 'Jakarta Barat' : `Sudin ${me?.sudin_nama ?? ''}`}`}
        action={
          <>
            <TrButton
              variant='secondary'
              icon={<Lu.Users className='size-4' />}
              onClick={() => setMassal(true)}
            >
              Buat akun operator sekolah
            </TrButton>
            <TrButton
              icon={<Lu.UserPlus className='size-4' />}
              onClick={() => setForm({ open: true, akun: null })}
            >
              Tambah akun
            </TrButton>
          </>
        }
      />
      <div className='flex w-full flex-wrap items-center gap-2'>
        <FilterChips
          label='Peran'
          menu
          options={chips}
          value={f.role}
          onChange={(v) => setF({ role: v || null, page: null })}
          className='flex-1'
        />
        <label className='bg-surface border-line focus-within:border-focus flex h-9 w-full items-center gap-2 rounded-[10px] border pr-3 pl-3.5 sm:w-[240px]'>
          <Lu.Search className='text-ink-2 size-4 shrink-0' />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder='Cari nama, email, atau NIP'
            aria-label='Cari akun'
            className='text-ink placeholder:text-ink-3 w-full min-w-0 bg-transparent text-[13px] outline-none'
          />
        </label>
        <div className='w-full sm:w-[180px]'>
          <TrSelect
            value={f.aktif}
            onChange={(e) => setF({ aktif: e.target.value || null, page: null })}
            aria-label='Saring status akun'
            className='border-line h-9 py-0 text-[13px] font-medium'
          >
            <option value=''>Status: semua</option>
            <option value='true'>Aktif</option>
            <option value='false'>Nonaktif</option>
          </TrSelect>
        </div>
      </div>
      {list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(a) => a.id}
          loading={!me || list.isPending}
          empty={
            <EmptyState
              icon={<Lu.UserRound className='size-5' />}
              title={berfilter ? 'Tidak ada akun yang cocok' : 'Belum ada akun'}
              description={
                berfilter
                  ? 'Ubah kata kunci atau saringan untuk melihat akun lain.'
                  : 'Tambahkan akun operator sekolah atau staf Sudin.'
              }
              action={
                berfilter && (
                  <TrButton
                    variant='secondary'
                    size='sm'
                    onClick={() =>
                      setF({
                        search: null,
                        role: null,
                        aktif: null,
                        page: null
                      })
                    }
                  >
                    Hapus saringan
                  </TrButton>
                )
              }
            />
          }
          footer={
            list.data && (
              <Pager
                page={list.data.pagination.page}
                maxPage={list.data.pagination.max_page}
                total={list.data.pagination.total}
                shown={list.data.data.length}
                onPage={(p) => setF({ page: p })}
              />
            )
          }
        />
      )}

      <AkunFormDialog
        open={form.open}
        akun={form.akun}
        actorRole={me?.role}
        onOpenChange={(o) => setForm((s) => ({ ...s, open: o }))}
      />
      {massal && <OperatorMassalDialog onClose={() => setMassal(false)} />}
      <ResetPasswordDialog akun={reset} onOpenChange={(o) => !o && setReset(null)} />
      <ConfirmDialog
        open={!!nonaktif}
        onOpenChange={(o) => !o && setNonaktif(null)}
        title='Nonaktifkan akun?'
        items={
          nonaktif
            ? [
                {
                  label: 'Akun',
                  value: `${nonaktif.name} · ${nonaktif.username ?? nonaktif.email}`
                },
                {
                  label: 'Peran',
                  value: `${ROLE_LABEL[nonaktif.role]}${nonaktif.sekolah_nama ? ` · ${nonaktif.sekolah_nama}` : ''}`
                }
              ]
            : undefined
        }
        consequence='Pemilik akun tidak bisa masuk lagi dan semua sesinya dikeluarkan. Akun bisa diaktifkan kembali lewat Ubah akun.'
        confirmLabel='Ya, nonaktifkan'
        loadingText='Menonaktifkan…'
        danger
        loading={matikan.isPending}
        onConfirm={() => nonaktif && matikan.mutate(nonaktif)}
      />
    </>
  );
}
