import { TrPage } from '@/components/teralur/page';
import { BantuanView } from '@/features/profil/components/bantuan-view';

export const metadata = { title: 'Bantuan & kontak Sudin' };

export default function Page() {
  return (
    <TrPage crumb='Bantuan & kontak Sudin'>
      <BantuanView />
    </TrPage>
  );
}
