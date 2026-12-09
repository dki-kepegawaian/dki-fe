import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { KinerjaView } from '@/features/kinerja-p3k/components/kinerja-view';

export const metadata = { title: 'Kinerja P3K PW' };

export default function Page() {
  return (
    <TrPage crumb='Kinerja P3K PW'>
      <Suspense>
        <KinerjaView />
      </Suspense>
    </TrPage>
  );
}
