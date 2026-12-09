'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import { ErrorState, PageBody, Panel } from '@/components/teralur/ui';

export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <PageBody>
      <Panel>
        <ErrorState message={error.message || undefined} onRetry={reset} />
      </Panel>
    </PageBody>
  );
}
