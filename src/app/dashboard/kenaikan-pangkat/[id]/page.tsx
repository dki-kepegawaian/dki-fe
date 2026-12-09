import { TrPage } from '@/components/teralur/page';
import { DetailKPView } from '@/features/kenaikan-pangkat/components/kp-views';

export const metadata = { title: 'Kenaikan Pangkat' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Kenaikan Pangkat'>
      <DetailKPView id={id} />
    </TrPage>
  );
}
