import { TrPage } from '@/components/teralur/page';
import { PenilaianDetailView } from '@/features/kinerja-p3k/components/penilaian-detail-view';

export const metadata = { title: 'Dokumen penilaian kinerja' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Kinerja P3K PW'>
      <PenilaianDetailView id={id} />
    </TrPage>
  );
}
