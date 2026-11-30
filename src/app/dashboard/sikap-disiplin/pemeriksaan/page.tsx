import { PemanggilanPemeriksaanView } from '@/features/sikap-disiplin/components/pemanggilan-pemeriksaan-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pemanggilan & Pemeriksaan - Teralur Kepegawaian DKI'
};

export default function PemanggilanPemeriksaanPage() {
  return <PemanggilanPemeriksaanView />;
}
