import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AppShell } from '@/components/teralur/app-shell';

export const metadata: Metadata = {
  title: 'Teralur',
  robots: { index: false, follow: false }
};

// Halaman dasbor membaca token di klien dan memakai search params,
// jadi dibungkus Suspense agar tidak gagal saat prerender.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
