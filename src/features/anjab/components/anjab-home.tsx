'use client';

import { TrPage } from '@/components/teralur/page';
import { Panel, SkeletonRows } from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { PantauView } from './pantau-view';
import { OperatorHome } from './perbarui-view';

/** /dashboard/anjab: operator → A4 (sekolahnya), peran lain → A3 (pantau pembaruan). */
export function AnjabHome() {
  const { data: me, isLoading } = useMe();
  if (isLoading || !me)
    return (
      <TrPage crumb='Analisis Jabatan'>
        <Panel>
          <SkeletonRows />
        </Panel>
      </TrPage>
    );
  return me.role === 'operator_sekolah' ? <OperatorHome /> : <PantauView />;
}
