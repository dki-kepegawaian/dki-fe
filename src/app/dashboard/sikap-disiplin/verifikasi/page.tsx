import { VerifikasiAwalView } from '@/features/sikap-disiplin/components/verifikasi-awal-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Verifikasi Awal Kasus - Teralur Kepegawaian DKI'
};

export default function VerifikasiAwalPage() {
  return <VerifikasiAwalView />;
}
