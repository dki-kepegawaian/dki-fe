import { TrPage } from '@/components/teralur/page';
import { AkunView } from '@/features/akun/components/akun-view';

export const metadata = { title: 'Kelola akun' };

export default function Page() {
  return (
    <TrPage crumb='Kelola akun'>
      <AkunView />
    </TrPage>
  );
}
