import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { SuratDaftar } from '@/features/surat/components/surat-home';

export const metadata = { title: 'Daftar surat' };

export default function Page() {
  return (
    <TrPage crumb='Surat & Arsip / Generator surat / Daftar surat'>
      <Suspense>
        <SuratDaftar />
      </Suspense>
    </TrPage>
  );
}
