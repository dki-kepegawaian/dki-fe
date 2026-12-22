'use client';

import { Lu } from '@/components/icons';
import { Badge } from '@/components/teralur/status-badge';
import { TrButton } from '@/components/teralur/ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { rentang } from '@/lib/format';
import type { Periode } from '../api/types';
import { type TahapPeriode, tahapPeriode } from '../periode';

const TAHAP: Record<TahapPeriode, { label: string; tone: 'draf' | 'diproses' | 'selesai' }> = {
  persiapan: { label: 'Disiapkan Sudin', tone: 'draf' },
  berjalan: { label: 'Sedang diisi sekolah', tone: 'diproses' },
  ditutup: { label: 'Pengisian ditutup', tone: 'selesai' }
};

/** Pemilih periode Anjab: periode saat ini, yang akan datang, dan sebelumnya. */
export function PeriodeSwitcher({
  items,
  aktif,
  saatIni,
  onChange
}: {
  items: Periode[];
  aktif: Periode;
  saatIni: Periode;
  onChange: (id: string) => void;
}) {
  const tahap = TAHAP[tahapPeriode(aktif)];
  const grup = [
    { label: 'Saat ini', rows: items.filter((p) => p.tahun_ajaran === saatIni.tahun_ajaran) },
    { label: 'Berikutnya', rows: items.filter((p) => p.tahun_ajaran > saatIni.tahun_ajaran) },
    { label: 'Sebelumnya', rows: items.filter((p) => p.tahun_ajaran < saatIni.tahun_ajaran) }
  ].filter((g) => g.rows.length > 0);
  const isi = (
    <>
      <Lu.CalendarDays className='text-ink-2 size-4 shrink-0' />
      Tahun ajaran {aktif.tahun_ajaran}
    </>
  );

  return (
    <div className='flex w-full flex-wrap items-center gap-x-3 gap-y-2'>
      {items.length > 1 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Ganti periode, sekarang tahun ajaran ${aktif.tahun_ajaran}`}
            className='text-ink bg-surface border-line hover:bg-sunken focus-visible:ring-focus inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border px-3.5 text-sm font-medium outline-none focus-visible:ring-2'
          >
            {isi}
            <Lu.ChevronDown className='text-ink-2 size-4 shrink-0' />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align='start'
            className='border-line max-h-[360px] w-[380px] max-w-[calc(100vw-2rem)] border p-1.5 shadow-lg'
          >
            <DropdownMenuRadioGroup value={aktif.id} onValueChange={(v) => onChange(v as string)}>
              {grup.map((g) => (
                <DropdownMenuGroup key={g.label}>
                  <DropdownMenuLabel className='text-ink-2 px-2.5 pt-2'>
                    {g.label}
                  </DropdownMenuLabel>
                  {g.rows.map((p) => (
                    <DropdownMenuRadioItem
                      key={p.id}
                      value={p.id}
                      closeOnClick
                      className='text-ink cursor-pointer py-2 pl-2.5'
                    >
                      <span className='flex min-w-0 flex-col gap-0.5'>
                        <span className='text-sm font-medium'>{p.tahun_ajaran}</span>
                        <span className='text-ink-2 text-xs'>
                          {TAHAP[tahapPeriode(p)].label} ·{' '}
                          {rentang(p.tanggal_buka, p.tanggal_tutup)}
                        </span>
                      </span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuGroup>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className='text-ink inline-flex items-center gap-2 text-sm font-medium'>{isi}</span>
      )}
      <Badge tone={tahap.tone}>{tahap.label}</Badge>
      {aktif.id !== saatIni.id && (
        <TrButton variant='ghost' size='sm' onClick={() => onChange(saatIni.id)}>
          Kembali ke periode saat ini ({saatIni.tahun_ajaran})
        </TrButton>
      )}
    </div>
  );
}
