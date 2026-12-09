import { SekolahView } from '@/features/anjab/components/tinjau-view';

export const metadata = { title: 'Anjab Sekolah' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SekolahView id={id} />;
}
