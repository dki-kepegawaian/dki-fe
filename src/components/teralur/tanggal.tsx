'use client';

// Isian tanggal dan bulan: Popover + Calendar shadcn. Nilainya tetap teks YYYY-MM-DD / YYYY-MM.

import * as React from 'react';
import { id as lokal } from 'react-day-picker/locale';
import { Lu } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { bulanTahun, tgl, tglPanjang } from '@/lib/format';
import { isoLokal } from '@/lib/hari-kerja';
import { cn } from '@/lib/utils';
import { controlCls, panelCls, TrInput } from './ui';

const keTanggal = (v?: string) => (v ? new Date(`${v.slice(0, 10)}T00:00:00`) : undefined);

function Pemicu({
  id,
  invalid,
  disabled,
  className,
  kosong,
  children,
  ...props
}: {
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  kosong: boolean;
  children: React.ReactNode;
  'aria-label'?: string;
}) {
  return (
    // role combobox: nilainya ikut dibacakan pembaca layar, bukan hanya labelnya.
    <PopoverTrigger
      id={id}
      role='combobox'
      data-isian=''
      disabled={disabled}
      aria-invalid={invalid || undefined}
      className={cn(
        controlCls(invalid),
        'flex cursor-pointer items-center gap-2.5 text-left disabled:cursor-not-allowed',
        kosong && 'text-ink-3',
        className
      )}
      {...props}
    >
      <Lu.CalendarDays className='text-ink-2 size-4 shrink-0' />
      <span className='min-w-0 flex-1 truncate'>{children}</span>
    </PopoverTrigger>
  );
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  id?: string;
  className?: string;
  'aria-label'?: string;
}

export function DateInput({
  value,
  onChange,
  min,
  max,
  prefix,
  type = 'date',
  invalid,
  disabled,
  className,
  ...props
}: Props & {
  /** Teks tetap di depan nilai, mis. "TMT pensiun ≤". */
  prefix?: string;
  type?: 'date' | 'datetime-local';
}) {
  const [open, setOpen] = React.useState(false);
  const berjam = type === 'datetime-local';
  const jam = value.slice(11, 16);
  const pilih = keTanggal(value);
  const awal = keTanggal(min);
  const akhir = keTanggal(max);
  const [kini] = React.useState(() => new Date());
  const batas = [awal && { before: awal }, akhir && { after: akhir }].filter((x) => !!x);

  const kalender = (
    <Popover open={open} onOpenChange={setOpen}>
      <Pemicu
        {...props}
        invalid={invalid}
        disabled={disabled}
        className={className}
        kosong={!value && !prefix}
      >
        {[prefix, value ? (berjam || prefix ? tgl : tglPanjang)(value.slice(0, 10)) : '']
          .filter(Boolean)
          .join(' ') || 'Pilih tanggal'}
      </Pemicu>
      <PopoverContent align='start' className={cn(panelCls, 'w-auto')}>
        <Calendar
          mode='single'
          required
          autoFocus
          locale={lokal}
          captionLayout='dropdown'
          selected={pilih}
          defaultMonth={
            pilih ?? (akhir && akhir < kini ? akhir : awal && awal > kini ? awal : kini)
          }
          startMonth={awal ?? new Date(1940, 0)}
          endMonth={akhir ?? new Date(kini.getFullYear() + 10, 11)}
          disabled={batas}
          onSelect={(d) => {
            const t = isoLokal(d);
            onChange(berjam ? `${t}T${jam || '08:00'}` : t);
            setOpen(false);
          }}
        />
        {value && (
          <Button
            variant='ghost'
            size='sm'
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
          >
            Kosongkan
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
  if (!berjam) return kalender;
  return (
    <div className='flex w-full gap-2'>
      {kalender}
      <TrInput
        type='time'
        aria-label='Jam'
        value={jam}
        disabled={disabled || !value}
        invalid={invalid}
        onChange={(e) => e.target.value && onChange(`${value.slice(0, 10)}T${e.target.value}`)}
        className='w-[110px] shrink-0 [&::-webkit-calendar-picker-indicator]:hidden'
      />
    </div>
  );
}

/** Pilih bulan; `min` berbentuk YYYY-MM. */
export function MonthInput({ value, onChange, min = '', max = '9999', ...props }: Props) {
  const [open, setOpen] = React.useState(false);
  const [tahun, setTahun] = React.useState(0);
  const buka = (o: boolean) => {
    if (o) setTahun(Number((value || min).slice(0, 4)) || new Date().getFullYear());
    setOpen(o);
  };
  return (
    <Popover open={open} onOpenChange={buka}>
      <Pemicu {...props} kosong={!value}>
        {value ? bulanTahun(`${value}-01`) : 'Pilih bulan'}
      </Pemicu>
      <PopoverContent align='start' className={cn(panelCls, 'w-64')}>
        <div className='flex items-center justify-between'>
          <Button
            variant='ghost'
            size='icon'
            aria-label='Tahun sebelumnya'
            disabled={`${tahun - 1}-12` < min}
            onClick={() => setTahun(tahun - 1)}
          >
            <Lu.ChevronLeft className='size-4' />
          </Button>
          <span aria-live='polite' className='text-sm font-medium'>
            {tahun}
          </span>
          <Button
            variant='ghost'
            size='icon'
            aria-label='Tahun berikutnya'
            disabled={`${tahun + 1}-01` > max}
            onClick={() => setTahun(tahun + 1)}
          >
            <Lu.ChevronRight className='size-4' />
          </Button>
        </div>
        <div className='grid grid-cols-3 gap-1'>
          {Array.from({ length: 12 }, (_, i) => {
            const b = `${tahun}-${String(i + 1).padStart(2, '0')}`;
            return (
              <Button
                key={b}
                variant={b === value ? 'default' : 'ghost'}
                size='sm'
                aria-label={bulanTahun(`${b}-01`)}
                aria-pressed={b === value}
                disabled={b < min || b > max}
                onClick={() => {
                  onChange(b);
                  setOpen(false);
                }}
              >
                {bulanTahun(`${b}-01`).slice(0, 3)}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
