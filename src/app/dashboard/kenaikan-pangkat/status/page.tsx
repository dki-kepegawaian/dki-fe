import { TrPage } from '@/components/teralur/page';
import { StatusKP } from '@/features/kenaikan-pangkat/components/status-kp';

export const metadata = { title: 'Status Kenaikan Pangkat' };

export default function Page() {
  return (
    <TrPage crumb='Kenaikan Pangkat / Status pengajuan'>
      <StatusKP />
    </TrPage>
  );
}
