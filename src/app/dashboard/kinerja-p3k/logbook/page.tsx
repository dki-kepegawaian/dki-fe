import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { LogbookRekapView } from '@/features/kinerja-p3k/components/logbook-view';

export const metadata = { title: 'Logbook harian P3K' };

export default function Page() {
  return (
    <TrPage crumb='Kinerja P3K PW / Logbook harian'>
      <Suspense>
        <LogbookRekapView />
      </Suspense>
    </TrPage>
  );
}
