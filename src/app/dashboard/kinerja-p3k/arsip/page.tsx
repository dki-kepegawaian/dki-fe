import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { ArsipView } from '@/features/kinerja-p3k/components/arsip-view';

export const metadata = { title: 'Arsip kinerja P3K' };

export default function Page() {
  return (
    <TrPage crumb='Kinerja P3K PW / Arsip Final'>
      <Suspense>
        <ArsipView />
      </Suspense>
    </TrPage>
  );
}
