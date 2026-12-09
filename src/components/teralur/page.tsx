'use client';

import * as React from 'react';
import { Crumb } from './app-shell';
import { PageBody } from './ui';

/** Pembungkus halaman: set breadcrumb top bar + isi berjarak Figma. */
export function TrPage({
  crumb,
  children,
  className
}: {
  crumb: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <>
      <Crumb trail={crumb} />
      <PageBody className={className}>{children}</PageBody>
    </>
  );
}
