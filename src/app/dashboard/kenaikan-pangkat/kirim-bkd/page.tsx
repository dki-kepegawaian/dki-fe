import { TrPage } from '@/components/teralur/page';
import { KirimBkdKP } from '@/features/kenaikan-pangkat/components/kirim-bkd-kp';

export const metadata = { title: 'Kirim Usulan ke BKD' };

export default function Page() {
  return (
    <TrPage crumb='Kenaikan Pangkat / Usulan ke BKD'>
      <KirimBkdKP />
    </TrPage>
  );
}
