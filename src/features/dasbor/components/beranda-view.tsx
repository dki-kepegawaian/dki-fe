'use client';

// /dashboard: beranda sesuai peran (D02 staf & admin, H1 operator sekolah, B1 pimpinan).

import { TrPage } from '@/components/teralur/page';
import { ErrorState, Skeleton } from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { BerandaPimpinan } from './beranda-pimpinan';
import { BerandaSekolah } from './beranda-sekolah';
import { BerandaSudin } from './beranda-sudin';

export function BerandaView() {
  const { data: me, isPending, isError, error, refetch } = useMe();

  if (isPending)
    return (
      <TrPage crumb='Beranda'>
        <Skeleton className='h-[236px] w-full rounded-[14px]' />
      </TrPage>
    );
  if (isError || !me)
    return (
      <TrPage crumb='Beranda'>
        <ErrorState message={error?.message} onRetry={() => refetch()} />
      </TrPage>
    );

  if (me.role === 'operator_sekolah')
    return (
      <TrPage crumb='Beranda' className='gap-6'>
        <BerandaSekolah />
      </TrPage>
    );
  if (me.role === 'pimpinan')
    return (
      <TrPage crumb='Beranda' className='gap-6'>
        <BerandaPimpinan />
      </TrPage>
    );
  return (
    <TrPage crumb='Beranda Sudin' className='gap-6'>
      <BerandaSudin />
    </TrPage>
  );
}
