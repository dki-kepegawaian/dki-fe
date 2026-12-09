import { TrPage } from '@/components/teralur/page';
import { SuratHome } from '@/features/surat/components/surat-home';

export const metadata = { title: 'Generator surat' };

export default function Page() {
  return (
    <TrPage crumb='Surat & Arsip / Generator surat'>
      <SuratHome />
    </TrPage>
  );
}
