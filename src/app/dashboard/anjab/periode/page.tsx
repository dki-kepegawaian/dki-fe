import { Suspense } from 'react';
import { PeriodeFormView } from '@/features/anjab/components/periode-form';

export const metadata = { title: 'Periode & Parameter Anjab' };

export default function Page() {
  return (
    <Suspense>
      <PeriodeFormView />
    </Suspense>
  );
}
