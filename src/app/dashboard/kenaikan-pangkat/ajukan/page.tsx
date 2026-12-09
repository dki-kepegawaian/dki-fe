import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { AjukanKP } from '@/features/kenaikan-pangkat/components/ajukan-kp';

export const metadata = { title: 'Pengajuan Kenaikan Pangkat' };

export default function Page() {
  return (
    <TrPage crumb='Kenaikan Pangkat / Pengajuan baru'>
      <Suspense>
        <AjukanKP />
      </Suspense>
    </TrPage>
  );
}
