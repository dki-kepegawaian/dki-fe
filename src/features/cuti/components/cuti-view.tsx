'use client';

// /dashboard/cuti: operator → C6 Status Cuti Sekolah, lainnya → Q1 Antrean Cuti.

import { Panel, SkeletonRows } from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { AntreanCuti } from './antrean-cuti';
import { StatusCutiSekolah } from './status-cuti-sekolah';

export function CutiView() {
  const { data: me } = useMe();
  if (!me)
    return (
      <Panel>
        <SkeletonRows />
      </Panel>
    );
  return me.role === 'operator_sekolah' ? <StatusCutiSekolah /> : <AntreanCuti />;
}
