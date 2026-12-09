import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { ArsipLogView } from '@/features/arsip/components/arsip-log';

export const metadata = { title: 'Log aktivitas arsip' };

export default function Page() {
  return (
    <TrPage crumb='Surat & Arsip / Log aktivitas'>
      <Suspense>
        <ArsipLogView />
      </Suspense>
    </TrPage>
  );
}
