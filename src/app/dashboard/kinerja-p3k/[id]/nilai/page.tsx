import { TrPage } from '@/components/teralur/page';
import { NilaiDrafView } from '@/features/kinerja-p3k/components/nilai-view';

export const metadata = { title: 'Input nilai kinerja' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <TrPage crumb='Kinerja P3K PW'>
      <NilaiDrafView id={id} />
    </TrPage>
  );
}
