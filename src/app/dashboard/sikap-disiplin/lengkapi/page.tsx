import { LengkapiLaporanView } from '@/features/sikap-disiplin/components/lengkapi-laporan-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Lengkapi Laporan Kasus - Teralur Kepegawaian DKI'
};

export default function LengkapiLaporanPage() {
  return <LengkapiLaporanView />;
}
