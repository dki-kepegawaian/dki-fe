'use client';

import React, { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { DUMMY_ACCOUNTS, getActiveAccount } from '@/features/auth/utils/dummy-auth';
import { KASUS_DISIPLIN_LIST, KasusDisiplinItem, KasusKategori } from '../types';
import { AksesTerbatasBadge, KasusStatusBadge } from './disiplin-shared';

const subscribeAuth = (callback: () => void) => {
  window.addEventListener('teralur-auth-change', callback);
  return () => window.removeEventListener('teralur-auth-change', callback);
};

const getServerAccount = () => DUMMY_ACCOUNTS.sudin;

type FilterTab = 'semua' | KasusKategori;

const FILTER_TABS: { key: FilterTab; label: string; count: number }[] = [
  { key: 'semua', label: 'Semua', count: 9 },
  { key: 'perlu_tindakan', label: 'Perlu tindakan', count: 2 },
  { key: 'berjalan', label: 'Berjalan', count: 4 },
  { key: 'selesai', label: 'Selesai', count: 3 }
];

export function RekapKasusDisiplinView() {
  const router = useRouter();
  const account = useSyncExternalStore(subscribeAuth, getActiveAccount, getServerAccount);
  const [filter, setFilter] = useState<FilterTab>('semua');

  const filtered = KASUS_DISIPLIN_LIST.filter(
    (item) => filter === 'semua' || item.kategori === filter
  );

  const getRowHref = (row: KasusDisiplinItem): string => {
    if (account.role === 'operator') return row.hrefOperator;
    if (account.role === 'pimpinan') return row.hrefPimpinan;
    return row.hrefSudin;
  };

  return (
    <div className='w-full max-w-[1360px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6'>
      {/* Header Row */}
      <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
        <div>
          <h1 className='text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'>
            Sikap Disiplin
          </h1>
          <p className='text-xs sm:text-sm text-slate-500 mt-1 font-medium'>
            Kasus dugaan pelanggaran · Jakarta Barat 2026
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-3 self-start sm:self-center'>
          <AksesTerbatasBadge />
          <button
            type='button'
            onClick={() => toast.success('Mengunduh rekap kasus Sikap Disiplin...')}
            className='inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 shadow-xs transition-colors'
          >
            <Icons.download className='w-4 h-4' />
            <span>Unduh rekap</span>
          </button>
          {account.role === 'operator' && (
            <Link
              href='/dashboard/sikap-disiplin/laporkan'
              className='inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs font-semibold shadow-xs transition-colors'
            >
              <Icons.add className='w-4 h-4' />
              <span>Laporkan pelanggaran</span>
            </Link>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
        <div className='bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs'>
          <p className='text-xs text-slate-500 font-medium'>Perlu tindakan Sudin</p>
          <p className='text-2xl font-extrabold text-amber-700 mt-1'>3</p>
          <p className='text-xs text-slate-400 mt-1'>Verifikasi, pemeriksaan, rekomendasi</p>
        </div>
        <div className='bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs'>
          <p className='text-xs text-slate-500 font-medium'>Menunggu keputusan</p>
          <p className='text-2xl font-extrabold text-slate-900 mt-1'>1</p>
          <p className='text-xs text-slate-400 mt-1'>Di meja pimpinan</p>
        </div>
        <div className='bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs'>
          <p className='text-xs text-slate-500 font-medium'>Tenggat ≤ 5 hari kerja</p>
          <p className='text-2xl font-extrabold text-rose-700 mt-1'>2</p>
          <p className='text-xs text-slate-400 mt-1'>DSP-2026-0005, DSP-2026-0008</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className='flex flex-wrap items-center gap-2'>
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type='button'
              onClick={() => setFilter(tab.key)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
                active
                  ? 'bg-[#e6f4f6] text-[#005060] border-[#005060]/40'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px]',
                  active ? 'bg-[#005060]/15 text-[#005060]' : 'bg-slate-100 text-slate-500'
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Card List (< md) */}
      <div className='md:hidden bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden'>
        {filtered.map((row) => (
          <Link
            key={row.nomor}
            href={getRowHref(row)}
            className='flex items-center justify-between gap-3 p-4 hover:bg-slate-50/60 transition-colors'
          >
            <div className='space-y-1.5 min-w-0'>
              <div className='flex items-center gap-2'>
                <span className='text-xs font-semibold text-slate-500'>{row.nomor}</span>
                <span className='text-slate-300'>·</span>
                <span className='text-xs text-slate-500 truncate'>{row.tahap}</span>
              </div>
              <p className='text-sm font-bold text-slate-900 truncate'>{row.nama}</p>
              <p className='text-xs text-slate-500 truncate'>{row.sekolah}</p>
              <div className='flex items-center gap-2 pt-0.5'>
                <KasusStatusBadge status={row.status} compact />
                {row.tenggat !== '—' && (
                  <span className='text-[11px] text-slate-400'>Tenggat {row.tenggat}</span>
                )}
              </div>
            </div>
            <Icons.chevronRight className='w-4 h-4 text-slate-400 shrink-0' />
          </Link>
        ))}
      </div>

      {/* Desktop Table (>= md) */}
      <div className='hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full text-left border-collapse'>
            <thead>
              <tr className='border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/50'>
                <th className='py-3.5 px-5'>Nomor kasus</th>
                <th className='py-3.5 px-5'>Pegawai · sekolah</th>
                <th className='py-3.5 px-5'>Tahap</th>
                <th className='py-3.5 px-5'>Tenggat</th>
                <th className='py-3.5 px-5 text-right'>Status</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-slate-100 text-xs sm:text-sm'>
              {filtered.map((row) => (
                <tr
                  key={row.nomor}
                  onClick={() => router.push(getRowHref(row))}
                  className='hover:bg-slate-50/70 transition-colors cursor-pointer'
                >
                  <td className='py-4 px-5 font-semibold text-slate-800 whitespace-nowrap'>
                    <Link
                      href={getRowHref(row)}
                      onClick={(e) => e.stopPropagation()}
                      className='hover:text-[#005060] transition-colors'
                    >
                      {row.nomor}
                    </Link>
                  </td>
                  <td className='py-4 px-5'>
                    <p className='font-bold text-slate-900'>{row.nama}</p>
                    <p className='text-xs text-slate-500 mt-0.5'>{row.sekolah}</p>
                  </td>
                  <td className='py-4 px-5 text-slate-700'>{row.tahap}</td>
                  <td className='py-4 px-5 text-slate-600 whitespace-nowrap'>{row.tenggat}</td>
                  <td className='py-4 px-5 text-right whitespace-nowrap'>
                    <KasusStatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className='px-5 py-3 border-t border-slate-100 text-[11px] text-slate-400'>
          Menampilkan {filtered.length} dari {KASUS_DISIPLIN_LIST.length} kasus · diperbarui 13 Nov
          2026, 08.45
        </div>
      </div>
    </div>
  );
}
