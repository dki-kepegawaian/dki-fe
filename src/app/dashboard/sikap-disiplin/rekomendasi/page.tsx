import { RekomendasiHukumanView } from '@/features/sikap-disiplin/components/rekomendasi-hukuman-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Rekomendasi Hukuman - Teralur Kepegawaian DKI'
};

export default function RekomendasiHukumanPage() {
  return <RekomendasiHukumanView />;
}
