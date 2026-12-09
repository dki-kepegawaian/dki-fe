import { Suspense } from 'react';
import { SuratDetailView } from '@/features/surat/components/surat-detail';

export const metadata = { title: 'Surat' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <SuratDetailView id={id} />
    </Suspense>
  );
}
