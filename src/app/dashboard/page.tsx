'use client';

import React, { useSyncExternalStore } from 'react';
import { DUMMY_ACCOUNTS, getActiveAccount } from '@/features/auth/utils/dummy-auth';
import { BerandaSekolahView } from '@/features/operator/components/beranda-sekolah-view';
import { RekapKepegawaianView } from '@/features/pimpinan/components/rekap-kepegawaian-view';
import { TugasSayaView } from '@/features/sudin/components/tugas-saya-view';

const subscribeAuth = (callback: () => void) => {
  window.addEventListener('teralur-auth-change', callback);
  return () => window.removeEventListener('teralur-auth-change', callback);
};

const getServerAccount = () => DUMMY_ACCOUNTS.sudin;

export default function DashboardHomePage() {
  const account = useSyncExternalStore(subscribeAuth, getActiveAccount, getServerAccount);

  if (account.role === 'operator') {
    return <BerandaSekolahView />;
  }

  if (account.role === 'pimpinan') {
    return <RekapKepegawaianView />;
  }

  return <TugasSayaView />;
}
