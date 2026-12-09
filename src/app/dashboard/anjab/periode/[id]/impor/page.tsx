import { ImporView } from '@/features/anjab/components/impor-view';

export const metadata = { title: 'Impor Data Master Anjab' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ImporView id={id} />;
}
