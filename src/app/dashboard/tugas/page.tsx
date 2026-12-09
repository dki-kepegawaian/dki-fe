import { TrPage } from '@/components/teralur/page';
import { TugasView } from '@/features/dasbor/components/tugas-view';

export const metadata = { title: 'Tugas Saya' };

export default function Page() {
  return (
    <TrPage crumb='Tugas Saya'>
      <TugasView />
    </TrPage>
  );
}
