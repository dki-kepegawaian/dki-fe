import { TrPage } from '@/components/teralur/page';
import { LaporForm } from '@/features/disiplin/components/lapor-form';

export const metadata = { title: 'Laporkan dugaan pelanggaran' };

export default function Page() {
  return (
    <TrPage crumb='Sikap Disiplin / Laporan baru'>
      <LaporForm />
    </TrPage>
  );
}
