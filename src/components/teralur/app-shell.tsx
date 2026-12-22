'use client';

// Kerangka aplikasi Teralur v10: sidebar 248px + top bar (breadcrumb, cari, notifikasi).
// Ukuran mengikuti frame D02/H1/B1 di Figma.

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { type NavIcon, ROLE_LABEL, navFor } from '@/config/nav-config';
import { useMe } from '@/features/auth/api/queries';
import { logout } from '@/features/auth/api/service';
import { apiPage } from '@/lib/api';
import { ErrorState } from './ui';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';

const ICONS: Record<NavIcon, typeof Lu.House> = {
  beranda: Lu.LayoutDashboard,
  tugas: Lu.ListChecks,
  pengajuan: Lu.Files,
  notifikasi: Lu.Clock3,
  cuti: Lu.CalendarDays,
  pensiun: Lu.BriefcaseBusiness,
  kenaikan: Lu.ChartNoAxesCombined,
  disiplin: Lu.ShieldAlert,
  anjab: Lu.ChartColumn,
  surat: Lu.Archive,
  dapodik: Lu.ExternalLink,
  kinerja: Lu.SquareCheck,
  data: Lu.Settings2,
  arsip: Lu.Archive,
  rekap: Lu.ChartColumn,
  keputusan: Lu.ListChecks,
  akun: Lu.UserCog
};

export function initials(name?: string): string {
  if (!name) return '';
  const words = name
    .replace(/,.*$/, '')
    .replace(/^(Drs?|Dr|Hj?|Ir)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase();
}

/** Penghitung badge menu (Tugas Saya / Notifikasi / Keputusan). */
function useCounters(role: string | undefined) {
  const tugas = useQuery({
    queryKey: ['shell', 'tugas-count'],
    queryFn: () => apiPage('/api/dasbor/tugas', { per_page: 1 }),
    enabled: role === 'staf_sudin' || role === 'admin',
    refetchInterval: 60_000
  });
  const notif = useQuery({
    queryKey: ['notifikasi', 'count'],
    queryFn: () => apiPage('/api/notifikasi', { per_page: 1, belum_dibaca: 1 }),
    enabled: !!role,
    refetchInterval: 60_000
  });
  const keputusan = useQuery({
    queryKey: ['shell', 'keputusan-count'],
    queryFn: () => apiPage('/api/disiplin', { per_page: 1, status: 'menunggu_keputusan' }),
    enabled: role === 'pimpinan',
    refetchInterval: 60_000
  });
  return {
    tugas: tugas.data?.pagination.total ?? 0,
    notifikasi: Number(notif.data?.belum_dibaca ?? notif.data?.pagination.total ?? 0),
    keputusan: keputusan.data?.pagination.total ?? 0
  };
}

function Brand() {
  return (
    <Link href='/dashboard' className='flex items-center gap-2.5 pb-5 pl-2'>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src='/teralur/logo.svg' alt='' className='size-9' />
      <span className='flex flex-col leading-[1.4] whitespace-nowrap'>
        <span className='text-ink text-lg font-semibold'>Teralur</span>
        <span className='text-ink-2 text-xs'>Kepegawaian DKI</span>
      </span>
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: me } = useMe();
  const role = me?.role;
  const groups = navFor(role);
  const counters = useCounters(role);

  const isActive = (url: string, match?: string[]) => {
    if (url === '/dashboard') return pathname === '/dashboard';
    return [url, ...(match ?? [])].some((u) => pathname === u || pathname.startsWith(`${u}/`));
  };

  const scope =
    role === 'operator_sekolah'
      ? me?.sekolah_nama
      : me?.sudin_nama
        ? me.sudin_nama
        : 'Semua wilayah';
  const accountSub =
    role === 'operator_sekolah'
      ? `Operator ${me?.sekolah_nama?.replace(/ Jakarta$/, '') ?? ''}`
      : role === 'pimpinan'
        ? 'Pejabat berwenang'
        : 'Akses sesuai mandat Sudin';

  const onLogout = async () => {
    await logout().catch(() => undefined);
    router.replace('/auth/sign-in');
  };

  return (
    <div className='flex h-full flex-col gap-1 px-4 pt-5 pb-4'>
      <div className='shrink-0'>
        <Brand />
        <div className='bg-sunken flex flex-col gap-0.5 rounded-[12px] px-3 py-2.5 leading-[1.4]'>
          <p className='text-ink text-[13px] font-medium'>{role ? ROLE_LABEL[role] : '…'}</p>
          <p className='text-ink-2 truncate text-xs'>{scope ?? '…'}</p>
        </div>
      </div>
      <nav
        className='-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 pt-3 pb-2'
        aria-label='Menu utama'
      >
        {groups.map((g, gi) => (
          <div key={gi} className={cn('flex flex-col gap-1', gi > 0 && 'pt-3')}>
            {g.label && (
              <p className='text-ink-3 pb-1 pl-3 text-xs leading-[1.4] font-medium'>{g.label}</p>
            )}
            {g.items.map((it) => {
              const active = isActive(it.url, it.match);
              const Icon = ICONS[it.icon];
              const count = it.counter ? counters[it.counter] : 0;
              return (
                <Link
                  key={it.url}
                  href={it.url}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex items-center gap-2.5 rounded-[10px] px-3 py-[9px] text-sm leading-[1.4] transition-colors',
                    active
                      ? 'bg-selected text-action font-semibold'
                      : 'text-ink hover:bg-sunken font-medium'
                  )}
                >
                  {active && (
                    <span className='bg-action absolute top-2.5 left-0 h-[18px] w-[3px] rounded-[2px]' />
                  )}
                  <Icon className='size-4 shrink-0' strokeWidth={2} />
                  <span className='min-w-0 flex-1 truncate'>{it.title}</span>
                  {count > 0 && (
                    <span className='bg-st-tindakan-bg text-st-tindakan-fg rounded-full px-2 py-px text-xs leading-[1.4] font-semibold'>
                      {count}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className='border-line mt-1 flex shrink-0 flex-col gap-1 border-t pt-2'>
        <Link
          href='/dashboard/bantuan'
          onClick={onNavigate}
          className={cn(
            'text-ink hover:bg-sunken flex items-center gap-2.5 rounded-[10px] px-3 py-[9px] text-sm leading-[1.4] font-medium',
            pathname === '/dashboard/bantuan' && 'bg-selected text-action font-semibold'
          )}
        >
          <Lu.CircleQuestionMark className='size-4' />
          Bantuan &amp; kontak Sudin
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger className='hover:bg-sunken data-popup-open:bg-selected/60 flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors outline-none'>
            <span className='bg-sunken text-ink-2 flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold'>
              {initials(me?.name)}
            </span>
            <span className='flex min-w-0 flex-1 flex-col leading-[1.4]'>
              <span className='text-ink truncate text-[13px] font-medium'>{me?.name ?? '…'}</span>
              <span className='text-ink-2 truncate text-xs'>{accountSub}</span>
            </span>
            <Lu.ChevronsUpDown className='text-ink-3 size-4 shrink-0' />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side='top'
            align='start'
            sideOffset={8}
            className='border-control/25 bg-surface w-56 rounded-[12px] border p-1.5 shadow-[0_12px_32px_-4px_rgba(16,34,43,0.18),0_4px_12px_-2px_rgba(16,34,43,0.08)] ring-0'
          >
            <DropdownMenuItem
              onClick={() => {
                onNavigate?.();
                router.push('/dashboard/profil');
              }}
              className='text-ink focus:bg-selected focus:text-action cursor-pointer gap-2 rounded-[8px] px-2.5 py-2 text-sm font-medium'
            >
              <Lu.UserRound className='size-4' />
              Profil akun
            </DropdownMenuItem>
            <DropdownMenuSeparator className='bg-line my-1' />
            <DropdownMenuItem
              variant='destructive'
              onClick={onLogout}
              className='text-st-ditolak-fg focus:bg-st-ditolak-bg focus:text-st-ditolak-fg cursor-pointer gap-2 rounded-[8px] px-2.5 py-2 text-sm font-medium'
            >
              <Lu.LogOut className='size-4' />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

/** Teks breadcrumb top bar, mis. "Teralur / Cuti". Halaman mengaturnya lewat <Crumb>. */
const CrumbContext = React.createContext<(c: string) => void>(() => undefined);

export function Crumb({ trail }: { trail: string }) {
  const set = React.useContext(CrumbContext);
  React.useEffect(() => set(trail), [trail, set]);
  return null;
}

function TopBar({ crumb, onMenu }: { crumb: string; onMenu: () => void }) {
  const router = useRouter();
  const { data: me } = useMe();
  const counters = useCounters(me?.role);
  const [q, setQ] = React.useState('');
  const isOperator = me?.role === 'operator_sekolah';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = q.trim();
    if (!s) return;
    const base = isOperator ? '/dashboard/pendidik' : '/dashboard/pengajuan';
    router.push(`${base}?search=${encodeURIComponent(s)}`);
  };

  return (
    <header className='flex w-full items-center gap-3 px-4 py-3.5 md:px-8'>
      <button
        type='button'
        aria-label='Buka menu'
        onClick={onMenu}
        className='text-ink hover:bg-sunken -ml-1 rounded-md p-1.5 lg:hidden'
      >
        <Lu.Menu className='size-5' />
      </button>
      <p className='text-ink-2 min-w-0 flex-1 truncate text-[13px] leading-[1.4]'>
        Teralur / {crumb}
      </p>
      <form
        onSubmit={submit}
        className='bg-surface border-line focus-within:border-focus hidden h-10 w-[340px] items-center gap-2 rounded-[10px] border pr-4 pl-3.5 md:flex'
        role='search'
      >
        <Lu.Search className='text-ink-2 size-4 shrink-0' />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={
            isOperator ? 'Cari NIP atau nama guru' : 'Cari NIP, nama guru, atau nomor registrasi'
          }
          className='text-ink placeholder:text-ink-3 w-full bg-transparent text-[13px] outline-none'
        />
      </form>
      <Link
        href='/dashboard/notifikasi'
        className='bg-surface border-line hover:bg-sunken flex items-center gap-2 rounded-[10px] border py-2 pr-2 pl-3.5'
      >
        <span className='text-ink text-[13px] leading-[1.4] font-medium'>Notifikasi</span>
        <span className='bg-action text-on-action rounded-full px-[7px] text-xs leading-[1.4] font-semibold'>
          {counters.notifikasi}
        </span>
      </Link>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [crumb, setCrumb] = React.useState('Beranda');
  const [open, setOpen] = React.useState(false);
  const me = useMe();
  const setCrumbStable = React.useCallback((c: string) => setCrumb(c), []);

  return (
    <CrumbContext.Provider value={setCrumbStable}>
      <div className='bg-canvas flex min-h-screen w-full'>
        <aside className='bg-surface border-line sticky top-0 hidden h-screen w-[248px] shrink-0 overflow-hidden border-r lg:block'>
          <SidebarContent />
        </aside>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side='left' className='bg-surface w-[280px] p-0'>
            <SheetTitle className='sr-only'>Menu</SheetTitle>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        <div className='flex min-w-0 flex-1 flex-col'>
          <TopBar crumb={crumb} onMenu={() => setOpen(true)} />
          <main id='main-content' className='flex w-full flex-1 flex-col'>
            {/* Halaman menunggu data akun; tanpa ini, server yang putus tampil sebagai kerangka abu selamanya. */}
            {me.isError && !me.data ? (
              <div className='p-4 md:p-8'>
                <ErrorState message={me.error.message} onRetry={() => void me.refetch()} />
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </CrumbContext.Provider>
  );
}
