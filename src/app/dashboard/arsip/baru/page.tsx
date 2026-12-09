import { Suspense } from 'react';
import { ArsipUnggahView } from '@/features/arsip/components/arsip-unggah';

export const metadata = { title: 'Arsipkan dokumen' };

export default function Page() {
  return (
    <Suspense>
      <ArsipUnggahView />
    </Suspense>
  );
}
