import { TrPage } from '@/components/teralur/page';
import { ProfilView } from '@/features/profil/components/profil-view';

export const metadata = { title: 'Profil akun' };

export default function Page() {
  return (
    <TrPage crumb='Profil akun'>
      <ProfilView />
    </TrPage>
  );
}
