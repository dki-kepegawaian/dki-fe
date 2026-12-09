import { TrPage } from '@/components/teralur/page';
import { CutiView } from '@/features/cuti/components/cuti-view';

export const metadata = { title: 'Cuti' };

export default function Page() {
  return (
    <TrPage crumb='Cuti'>
      <CutiView />
    </TrPage>
  );
}
