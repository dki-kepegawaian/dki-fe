import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { DapodikView } from '@/features/dapodik/components/dapodik-view';

export const metadata = { title: 'Layanan Dapodik' };

export default function Page() {
  return (
    <TrPage crumb='Layanan Dapodik'>
      <Suspense>
        <DapodikView />
      </Suspense>
    </TrPage>
  );
}
