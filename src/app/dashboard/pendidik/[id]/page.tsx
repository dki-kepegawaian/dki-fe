import { TrPage } from '@/components/teralur/page';
import { PendidikDetailView } from '@/features/pendidik/components/pendidik-detail-view';

export const metadata = { title: 'Profil pendidik' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Data Pendidik'>
      <PendidikDetailView id={id} />
    </TrPage>
  );
}
