import { TrPage } from '@/components/teralur/page';
import { PengajuanView } from '@/features/dasbor/components/pengajuan-view';

export const metadata = { title: 'Daftar Pengajuan' };

export default function Page() {
  return (
    <TrPage crumb='Daftar Pengajuan'>
      <PengajuanView />
    </TrPage>
  );
}
