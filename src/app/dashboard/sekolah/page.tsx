import { TrPage } from '@/components/teralur/page';
import { SekolahView } from '@/features/sekolah/components/sekolah-view';

export const metadata = { title: 'Kelola sekolah' };

export default function Page() {
  return (
    <TrPage crumb='Kelola sekolah'>
      <SekolahView />
    </TrPage>
  );
}
