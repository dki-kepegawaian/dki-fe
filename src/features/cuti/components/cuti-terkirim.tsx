'use client';

// C2 Pengajuan Cuti Terkirim.

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Crumb } from '@/components/teralur/app-shell';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import { ErrorState, Panel, PanelTitle, Skeleton, TrButton } from '@/components/teralur/ui';
import { cutiDetailQuery } from '../api/queries';
import { perluNotaDinas, tanggalCuti } from '../utils';

export function CutiTerkirim({ id }: { id: string }) {
  const router = useRouter();
  const { data: c, isLoading, error, refetch } = useQuery(cutiDetailQuery(id));

  if (error)
    return (
      <Panel>
        <ErrorState message={error.message} onRetry={() => refetch()} />
      </Panel>
    );

  return (
    <>
      {c && <Crumb trail={`Cuti / ${c.nomor}`} />}
      <div className='bg-surface border-line flex w-full flex-col overflow-hidden rounded-[16px] border'>
        <div className='bg-canvas border-line flex h-[176px] items-center justify-center border-b'>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src='/teralur/ilustrasi-cuti.svg' alt='' className='h-[140px] w-auto' />
        </div>
        <div className='flex flex-col gap-5 px-7 pt-5 pb-7'>
          <div className='flex flex-col gap-3'>
            <h1 className='text-ink flex items-center gap-3 text-[22px] leading-[1.25] font-semibold'>
              <Lu.CircleCheck className='text-st-selesai-fg size-6 shrink-0' />
              Pengajuan cuti terkirim
            </h1>
            {c ? (
              <p className='text-ink-2 text-sm leading-[1.4]'>
                Sudin sudah menerima notifikasi pengajuan {c.pendidik?.nama ?? ''}.
              </p>
            ) : (
              <Skeleton className='h-3 w-[320px]' />
            )}
          </div>
          <div className='bg-sunken flex flex-wrap items-start gap-x-6 gap-y-3 rounded-[12px] px-[18px] py-4'>
            <div className='flex flex-col gap-1 leading-[1.4]'>
              <p className='text-ink-2 text-xs'>Nomor registrasi</p>
              <p className='text-ink text-xl font-semibold'>{c?.nomor ?? '…'}</p>
            </div>
            <div className='flex flex-col items-start gap-1 leading-[1.4]'>
              <p className='text-ink-2 text-xs'>Status</p>
              {c && <StatusBadge modul='cuti' status={c.status} />}
            </div>
            <div className='flex flex-col gap-1 leading-[1.4]'>
              <p className='text-ink-2 text-xs'>Tanggal cuti</p>
              <p className='text-ink text-sm font-medium'>{c ? tanggalCuti(c) : '…'}</p>
            </div>
          </div>
          <div className='flex flex-wrap items-center justify-end gap-3'>
            <TrButton
              variant='secondary'
              onClick={() => router.push('/dashboard/cuti/ajukan')}
              icon={<Lu.Plus className='size-4' />}
            >
              Ajukan cuti lain
            </TrButton>
            <TrButton disabled={isLoading} onClick={() => router.push(`/dashboard/cuti/${id}`)}>
              Lihat status
              <Lu.ChevronRight className='size-4' />
            </TrButton>
          </div>
        </div>
      </div>

      <Panel className='flex flex-col gap-4'>
        <PanelTitle>Langkah berikutnya</PanelTitle>
        <div className='bg-st-diproses-bg text-st-diproses-fg flex items-start gap-3 rounded-[12px] px-[18px] py-3.5'>
          <Lu.Send className='mt-0.5 size-[18px] shrink-0' />
          <div className='flex flex-col gap-0.5 leading-[1.4]'>
            <p className='text-sm font-semibold'>Antar surat fisik ke Sudin dalam 3 hari kerja</p>
            <p className='text-[13px]'>
              Proses dimulai setelah Sudin menerima surat fisik. Langkah ini di luar sistem.
            </p>
          </div>
        </div>
        <ol className='flex flex-col gap-4'>
          {[
            'Bawa surat permohonan asli bertanda tangan Kepala Sekolah',
            ...(!c || perluNotaDinas(c.jenis) ? ['Lampirkan nota dinas dari kecamatan'] : []),
            `Sebutkan nomor ${c?.nomor ?? 'registrasi'} di loket Sudin`
          ].map((t, i) => (
            <li key={i} className='flex items-center gap-3'>
              <span className='bg-st-diproses-bg text-st-diproses-fg flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold'>
                {i + 1}
              </span>
              <span className='text-ink text-sm font-medium'>{t}</span>
            </li>
          ))}
        </ol>
      </Panel>
    </>
  );
}
