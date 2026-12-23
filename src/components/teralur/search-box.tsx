'use client';

import * as React from 'react';
import { Lu } from '@/components/icons';
import { cn } from '@/lib/utils';

/** Kotak cari baris filter; perubahan dikirim setelah pengguna berhenti mengetik. */
export function SearchBox({
  value,
  onChange,
  placeholder = 'Cari nama atau NIP',
  className
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [q, setQ] = React.useState(value);
  // Ikuti nilai URL (mis. dari top bar) tanpa effect.
  const [prev, setPrev] = React.useState(value);
  if (value !== prev) {
    setPrev(value);
    setQ(value);
  }
  React.useEffect(() => {
    if (q === value) return;
    const t = setTimeout(() => onChange(q), 350);
    return () => clearTimeout(t);
  }, [q, value, onChange]);
  return (
    <label
      className={cn(
        'bg-surface border-line focus-within:border-focus flex h-9 items-center gap-2 rounded-[10px] border pr-3 pl-3.5',
        className
      )}
    >
      <Lu.Search className='text-ink-2 size-4 shrink-0' />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className='text-ink placeholder:text-ink-3 w-full min-w-0 bg-transparent text-[13px] outline-none'
      />
      {q && (
        <button
          type='button'
          aria-label='Hapus pencarian'
          onClick={() => setQ('')}
          className='text-ink-2 cursor-pointer'
        >
          <Lu.X className='size-3.5' />
        </button>
      )}
    </label>
  );
}
