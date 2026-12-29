import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { TrPage } from '@/components/teralur/page';
import { LOGBOOK_AKTIF } from '@/features/kinerja-p3k/api/logbook';
import { LogbookPegawaiView } from '@/features/kinerja-p3k/components/logbook-view';

export const metadata = { title: 'Logbook harian P3K' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!LOGBOOK_AKTIF) notFound();
  const { id } = await params;
  return (
    <TrPage crumb='Kinerja P3K PW / Logbook harian'>
      <Suspense>
        <LogbookPegawaiView id={id} />
      </Suspense>
    </TrPage>
  );
}
