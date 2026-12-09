import { TrPage } from '@/components/teralur/page';
import { KeputusanListView } from '@/features/disiplin/components/pimpinan-screens';

export const metadata = { title: 'Keputusan' };

export default function Page() {
  return (
    <TrPage crumb='Keputusan'>
      <KeputusanListView />
    </TrPage>
  );
}
