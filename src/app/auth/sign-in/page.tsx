import type { Metadata } from 'next';
import { Suspense } from 'react';
import SignInViewPage from '@/features/auth/components/sign-in-view';

export const metadata: Metadata = {
  title: 'Masuk'
};

export default function Page() {
  return (
    <Suspense>
      <SignInViewPage />
    </Suspense>
  );
}
