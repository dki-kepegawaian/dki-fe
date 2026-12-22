'use client';

// Pintu masuk rute Kenaikan Pangkat: memilih layar sesuai peran dan status.

import { useQuery } from '@tanstack/react-query';
import { Crumb } from '@/components/teralur/app-shell';
import { ErrorState, Panel, Skeleton } from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { kpDetailQuery } from '../api/queries';
import { AntreanKP } from './antrean-kp';
import { BerandaOperatorKP } from './beranda-operator-kp';
import { peranKP } from './shared';
import { SkKP } from './sk-kp';
import { StatusKP } from './status-kp';
import { VerifikasiKP } from './verifikasi-kp';

function Memuat() {
  return (
    <div className='flex w-full flex-col gap-5'>
      <Skeleton className='h-10 w-[360px] rounded-[10px]' />
      <Skeleton className='h-[320px] w-full rounded-[14px]' />
    </div>
  );
}

/** /dashboard/kenaikan-pangkat: K1 untuk operator, Q3 untuk staf/admin/pimpinan. */
export function KenaikanPangkatView() {
  const me = useMe();
  if (me.isLoading) return <Memuat />;
  if (me.data?.role === 'operator_sekolah') return <BerandaOperatorKP />;
  return <AntreanKP />;
}

/** /dashboard/kenaikan-pangkat/[id]: K6 (operator), K3 (staf, diajukan), K5 (staf, diusulkan ke BKD; admin bila guru sudah pindah Sudin). */
export function DetailKPView({ id }: { id: string }) {
  const me = useMe();
  const peran = peranKP(me.data?.role);
  const q = useQuery({ ...kpDetailQuery(id), enabled: !!me.data && peran !== 'operator' });

  if (me.isLoading) return <Memuat />;
  if (peran === 'operator') return <StatusKP focusId={id} />;
  if (q.isLoading) return <Memuat />;
  if (q.isError || !q.data)
    return (
      <Panel className='w-full'>
        <ErrorState
          title='Pengajuan tidak bisa dibuka'
          message={q.error?.message}
          onRetry={() => q.refetch()}
        />
      </Panel>
    );
  const d = q.data;
  return (
    <>
      <Crumb trail={`Kenaikan Pangkat / ${d.nomor}`} />
      {d.status === 'diusulkan_ke_bkd' &&
      (peran === 'staf' || (me.data?.role === 'admin' && d.pindah_sudin)) ? (
        <SkKP key={d.id} data={d} staf={peran === 'staf'} />
      ) : (
        <VerifikasiKP key={`${d.id}-${d.updated_at}`} data={d} role={me.data?.role} />
      )}
    </>
  );
}
