import { StatusKasusSekolahView } from '@/features/sikap-disiplin/components/status-kasus-sekolah-view';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status Kasus Disiplin - Teralur Kepegawaian DKI'
};

export default function StatusKasusSekolahPage() {
  return <StatusKasusSekolahView />;
}
