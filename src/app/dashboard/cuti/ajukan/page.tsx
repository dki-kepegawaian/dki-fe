import { TrPage } from '@/components/teralur/page';
import { AjukanCuti } from '@/features/cuti/components/ajukan-cuti';

export const metadata = { title: 'Ajukan cuti' };

export default function Page() {
  return (
    <TrPage crumb='Cuti / Ajukan cuti'>
      <AjukanCuti />
    </TrPage>
  );
}
