import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { AjukanView } from '@/features/dapodik/components/ajukan-view';

export const metadata = { title: 'Ajukan layanan Dapodik' };

export default function Page() {
  return (
    <TrPage crumb='Layanan Dapodik / Tiket baru'>
      <Suspense>
        <AjukanView />
      </Suspense>
    </TrPage>
  );
}
