import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { NilaiBaruView } from '@/features/kinerja-p3k/components/nilai-view';

export const metadata = { title: 'Input nilai kinerja' };

export default function Page() {
  return (
    <TrPage crumb='Kinerja P3K PW'>
      <Suspense>
        <NilaiBaruView />
      </Suspense>
    </TrPage>
  );
}
