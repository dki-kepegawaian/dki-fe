import { TrPage } from '@/components/teralur/page';
import { TerimaSuratFisik } from '@/features/cuti/components/terima-surat-fisik';

export const metadata = { title: 'Penerimaan surat fisik' };

export default function Page() {
  return (
    <TrPage crumb='Cuti / Penerimaan surat fisik'>
      <TerimaSuratFisik />
    </TrPage>
  );
}
