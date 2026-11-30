import { LaporkanPelanggaranView } from '@/features/sikap-disiplin/components/laporkan-pelanggaran-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Laporkan Dugaan Pelanggaran - Teralur Kepegawaian DKI'
};

export default function LaporkanPelanggaranPage() {
  return <LaporkanPelanggaranView />;
}
