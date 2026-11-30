import { TetapkanKeputusanView } from '@/features/sikap-disiplin/components/tetapkan-keputusan-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tetapkan Keputusan Hukuman - Teralur Kepegawaian DKI'
};

export default function TetapkanKeputusanPage() {
  return <TetapkanKeputusanView />;
}
