import { TrPage } from '@/components/teralur/page';
import { KasusDetailView } from '@/features/disiplin/components/kasus-detail';

export const metadata = { title: 'Kasus disiplin' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Sikap Disiplin'>
      <KasusDetailView id={id} />
    </TrPage>
  );
}
