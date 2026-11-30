import { RekapKasusDisiplinView } from '@/features/sikap-disiplin/components/rekap-kasus-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sikap Disiplin - Teralur Kepegawaian DKI'
};

export default function SikapDisiplinPage() {
  return <RekapKasusDisiplinView />;
}
