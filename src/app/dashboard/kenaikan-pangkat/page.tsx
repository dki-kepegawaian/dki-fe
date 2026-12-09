import { TrPage } from '@/components/teralur/page';
import { KenaikanPangkatView } from '@/features/kenaikan-pangkat/components/kp-views';

export const metadata = { title: 'Kenaikan Pangkat' };

export default function Page() {
  return (
    <TrPage crumb='Kenaikan Pangkat'>
      <KenaikanPangkatView />
    </TrPage>
  );
}
