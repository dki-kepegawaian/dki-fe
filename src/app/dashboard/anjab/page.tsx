import { Suspense } from 'react';
import { AnjabHome } from '@/features/anjab/components/anjab-home';

export const metadata = { title: 'Analisis Jabatan' };

export default function Page() {
  return (
    <Suspense>
      <AnjabHome />
    </Suspense>
  );
}
