import { TrPage } from '@/components/teralur/page';
import { NotifikasiView } from '@/features/notifikasi/components/notifikasi-view';

export const metadata = { title: 'Notifikasi' };

export default function Page() {
  return (
    <TrPage crumb='Notifikasi'>
      <NotifikasiView />
    </TrPage>
  );
}
