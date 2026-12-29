'use client';

// Persyaratan selain berkas (teks, angka, tanggal) yang diatur Sudin.

import { DateInput } from '@/components/teralur/tanggal';
import { Field, InfoGrid, Panel, PanelTitle, TrInput } from '@/components/teralur/ui';
import type { IsianKP, SyaratKP } from '../api/types';
import { tglP } from './shared';

export type Isian = Record<string, string>;

/** Pesan galat per kode; kosong = siap dikirim. Aturan sama dengan backend (cekIsian). */
export function cekIsian(syarat: SyaratKP[], isian: Isian): Isian {
  const e: Isian = {};
  for (const s of syarat) {
    const v = (isian[s.kode] ?? '').trim();
    if (!v) {
      if (s.wajib) e[s.kode] = `${s.label} wajib diisi.`;
    } else if (s.tipe === 'angka' && !/^\d+([.,]\d+)?$/.test(v)) e[s.kode] = 'Isi dengan angka.';
  }
  return e;
}

export function IsianSyaratFields({
  syarat,
  isian,
  onChange,
  errors
}: {
  syarat: SyaratKP[];
  isian: Isian;
  onChange: (v: Isian) => void;
  errors: Isian;
}) {
  return (
    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
      {syarat.map((s) => {
        const set = (v: string) => onChange({ ...isian, [s.kode]: v });
        const nilai = isian[s.kode] ?? '';
        return (
          <Field key={s.kode} label={s.label} required={s.wajib} error={errors[s.kode]}>
            {s.tipe === 'tanggal' ? (
              <DateInput value={nilai} onChange={set} invalid={!!errors[s.kode]} />
            ) : (
              <TrInput
                value={nilai}
                maxLength={500}
                inputMode={s.tipe === 'angka' ? 'decimal' : undefined}
                invalid={!!errors[s.kode]}
                onChange={(e) => set(e.target.value)}
              />
            )}
          </Field>
        );
      })}
    </div>
  );
}

/** Isian yang sudah dikirim, baca saja. */
export function IsianPanel({ isian }: { isian?: IsianKP[] }) {
  if (!isian?.length) return null;
  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle>Isian persyaratan</PanelTitle>
      <InfoGrid
        items={isian.map((x) => ({
          label: x.label,
          value: x.tipe === 'tanggal' && x.nilai ? tglP(x.nilai) : x.nilai
        }))}
      />
    </Panel>
  );
}
