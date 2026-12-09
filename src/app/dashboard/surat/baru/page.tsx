import { Suspense } from 'react';
import { SuratBaruView } from '@/features/surat/components/surat-form';

export const metadata = { title: 'Buat surat' };

export default function Page() {
  return (
    <Suspense>
      <SuratBaruView />
    </Suspense>
  );
}
