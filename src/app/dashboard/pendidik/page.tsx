import { TrPage } from '@/components/teralur/page';
import { PendidikListView } from '@/features/pendidik/components/pendidik-list-view';

export const metadata = { title: 'Data pendidik' };

export default function Page() {
  return (
    <TrPage crumb='Data sekolah & guru / Pendidik'>
      <PendidikListView />
    </TrPage>
  );
}
