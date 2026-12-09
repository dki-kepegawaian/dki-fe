import { TrPage } from '@/components/teralur/page';
import { CutiTerkirim } from '@/features/cuti/components/cuti-terkirim';

export const metadata = { title: 'Pengajuan cuti terkirim' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Cuti'>
      <CutiTerkirim id={id} />
    </TrPage>
  );
}
