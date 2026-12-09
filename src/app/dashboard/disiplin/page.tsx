import { TrPage } from '@/components/teralur/page';
import { DisiplinListView } from '@/features/disiplin/components/disiplin-list';

export const metadata = { title: 'Sikap Disiplin' };

export default function Page() {
  return (
    <TrPage crumb='Sikap Disiplin'>
      <DisiplinListView />
    </TrPage>
  );
}
