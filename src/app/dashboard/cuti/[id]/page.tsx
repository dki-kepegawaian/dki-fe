import { TrPage } from '@/components/teralur/page';
import { CutiDetail } from '@/features/cuti/components/cuti-detail';

export const metadata = { title: 'Pengajuan cuti' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Cuti'>
      <CutiDetail id={id} />
    </TrPage>
  );
}
