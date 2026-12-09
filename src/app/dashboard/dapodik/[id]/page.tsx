import { TrPage } from '@/components/teralur/page';
import { TiketDetailView } from '@/features/dapodik/components/tiket-detail-view';

export const metadata = { title: 'Tiket Dapodik' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Layanan Dapodik'>
      <TiketDetailView id={id} />
    </TrPage>
  );
}
