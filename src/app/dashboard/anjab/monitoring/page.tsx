import { Suspense } from 'react';
import { MonitoringView } from '@/features/anjab/components/monitoring-view';

export const metadata = { title: 'Monitoring Anjab' };

export default function Page() {
  return (
    <Suspense>
      <MonitoringView />
    </Suspense>
  );
}
