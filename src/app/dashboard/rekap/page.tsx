import { TrPage } from '@/components/teralur/page';
import { RekapView } from '@/features/dasbor/components/rekap-view';

export const metadata = { title: 'Rekap kepegawaian' };

export default function Page() {
  return (
    <TrPage crumb='Rekap kepegawaian'>
      <RekapView />
    </TrPage>
  );
}
