import { Suspense } from 'react';
import { ArsipView } from '@/features/arsip/components/arsip-operator';

export const metadata = { title: 'Arsip' };

export default function Page() {
  return (
    <Suspense>
      <ArsipView />
    </Suspense>
  );
}
