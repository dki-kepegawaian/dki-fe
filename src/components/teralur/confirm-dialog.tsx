'use client';

import * as React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { TrButton } from './ui';

// Dialog konfirmasi (Figma "· Konfirmasi"): judul 22 semibold, kotak ringkasan abu, kalimat akibat,
// tombol "Periksa lagi" (sekunder) + aksi utama.
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  items,
  children,
  consequence,
  cancelLabel = 'Periksa lagi',
  confirmLabel,
  loadingText = 'Menyimpan…',
  loading,
  danger,
  onConfirm
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  items?: { label: React.ReactNode; value: React.ReactNode }[];
  children?: React.ReactNode;
  consequence?: React.ReactNode;
  cancelLabel?: string;
  confirmLabel: string;
  loadingText?: string;
  loading?: boolean;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !loading && onOpenChange(o)}>
      <DialogContent
        showCloseButton={false}
        className='bg-surface flex w-[480px] max-w-[calc(100%-2rem)] flex-col gap-5 rounded-[20px] p-7 ring-0 sm:max-w-[480px]'
      >
        <DialogTitle className='text-ink text-[22px] leading-[1.3] font-semibold'>
          {title}
        </DialogTitle>
        {items && items.length > 0 && (
          <dl className='bg-sunken flex flex-col gap-3.5 rounded-[12px] p-4'>
            {items.map((it, i) => (
              <div key={i} className='flex flex-col gap-0.5 leading-[1.4]'>
                <dt className='text-ink-2 text-xs'>{it.label}</dt>
                <dd className='text-ink text-[15px] font-medium'>{it.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {children}
        {consequence && (
          <DialogDescription className='text-ink-2 text-[15px] leading-[1.5]'>
            {consequence}
          </DialogDescription>
        )}
        <div className='flex flex-wrap items-center justify-end gap-3'>
          <TrButton variant='secondary' disabled={loading} onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </TrButton>
          <TrButton
            variant={danger ? 'danger' : 'primary'}
            loading={loading}
            loadingText={loadingText}
            onClick={onConfirm}
          >
            {confirmLabel}
          </TrButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
