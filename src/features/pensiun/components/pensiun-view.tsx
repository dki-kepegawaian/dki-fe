'use client';

import { TrPage } from '@/components/teralur/page';
import { Panel, Skeleton } from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { AntreanPensiun } from './antrean-pensiun';
import { StatusSekolah } from './status-sekolah';

/** /dashboard/pensiun: Q2 antrean (staf, admin, pimpinan) atau P6 status sekolah (operator). */
export function PensiunView() {
  const { data: me } = useMe();
  if (!me)
    return (
      <TrPage crumb='Pensiun'>
        <Skeleton className='h-8 w-[280px]' />
        <Panel className='h-[320px]' />
      </TrPage>
    );
  if (me.role === 'operator_sekolah')
    return (
      <TrPage crumb='Pensiun / Status pengajuan'>
        <StatusSekolah />
      </TrPage>
    );
  return (
    <TrPage crumb='Pensiun'>
      <AntreanPensiun />
    </TrPage>
  );
}
