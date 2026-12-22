'use client';

// Konfirmasi yang wajib menyertakan alasan: pembatalan pengajuan (KP dan Pensiun), penolakan BKD.

import * as React from 'react';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { Field, TrTextarea } from '@/components/teralur/ui';

export function AlasanDialog({
  open,
  onOpenChange,
  label = 'Alasan pembatalan',
  placeholder,
  onConfirm,
  ...props
}: Omit<
  React.ComponentProps<typeof ConfirmDialog>,
  'children' | 'cancelLabel' | 'danger' | 'onConfirm'
> & {
  label?: string;
  placeholder?: string;
  onConfirm: (alasan: string) => void;
}) {
  const [alasan, setAlasan] = React.useState('');
  const [coba, setCoba] = React.useState(false);
  const kosong = coba && !alasan.trim();
  return (
    <ConfirmDialog
      {...props}
      open={open}
      onOpenChange={(o) => {
        if (!o) setCoba(false);
        onOpenChange(o);
      }}
      cancelLabel='Kembali'
      danger
      onConfirm={() => {
        setCoba(true);
        if (alasan.trim()) onConfirm(alasan.trim());
      }}
    >
      <Field label={label} required error={kosong ? 'Alasan wajib diisi.' : undefined}>
        <TrTextarea
          rows={3}
          maxLength={1000}
          value={alasan}
          invalid={kosong}
          placeholder={placeholder}
          onChange={(e) => setAlasan(e.target.value)}
        />
      </Field>
    </ConfirmDialog>
  );
}
