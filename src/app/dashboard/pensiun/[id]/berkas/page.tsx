import { PerbaikanBerkas } from '@/features/pensiun/components/perbaikan-berkas';

export const metadata = { title: 'Unggah ulang berkas pensiun' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PerbaikanBerkas id={id} />;
}
