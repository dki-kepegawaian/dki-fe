import { PensiunDetail } from '@/features/pensiun/components/pensiun-detail';

export const metadata = { title: 'Pengajuan pensiun' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PensiunDetail id={id} />;
}
