'use client';

import { useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { TrSelect } from '@/components/teralur/pilihan';
import {} from '@/components/teralur/ui';
import { sekolahListQuery } from '../api/queries';

/** Saringan sekolah dalam lingkup akun, dikelompokkan per kecamatan. */
export function SekolahFilter({
  value,
  onChange
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const sekolah = useQuery(sekolahListQuery());
  const kecamatan = React.useMemo(() => {
    const m = new Map<string, { id: string; nama: string }[]>();
    for (const s of sekolah.data?.data ?? [])
      m.set(s.kecamatan || 'Lainnya', [...(m.get(s.kecamatan || 'Lainnya') ?? []), s]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [sekolah.data]);
  return (
    <div className='w-full sm:w-[240px]'>
      <TrSelect
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label='Saring sekolah'
        className='border-line h-9 py-0 text-[13px] font-medium'
      >
        <option value=''>Sekolah: semua</option>
        {kecamatan.map(([kec, items]) => (
          <optgroup key={kec} label={`Kecamatan ${kec}`}>
            {items.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </optgroup>
        ))}
      </TrSelect>
    </div>
  );
}
