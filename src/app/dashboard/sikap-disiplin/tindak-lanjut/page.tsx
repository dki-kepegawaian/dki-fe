import { CatatKeputusanView } from '@/features/sikap-disiplin/components/catat-keputusan-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Catat Keputusan & Tutup Kasus - Teralur Kepegawaian DKI'
};

export default function CatatKeputusanPage() {
  return <CatatKeputusanView />;
}
