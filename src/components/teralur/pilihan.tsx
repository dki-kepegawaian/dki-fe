'use client';

// Dropdown Teralur: Select shadcn, Combobox bila pilihannya banyak, dan isian teks dengan saran.

import { Autocomplete } from '@base-ui/react/autocomplete';
import * as React from 'react';
import { Lu } from '@/components/icons';
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger
} from '@/components/ui/combobox';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { controlCls, panelCls } from './ui';

interface Opsi {
  value: string;
  label: string;
  disabled?: boolean;
}
interface Grup {
  /** Kosong = tanpa judul kelompok. */
  label: string;
  items: Opsi[];
}

const teks = (n: React.ReactNode) => React.Children.toArray(n).join('');

function bacaOpsi(children: React.ReactNode): Grup[] {
  const grup: Grup[] = [];
  for (const el of React.Children.toArray(children)) {
    if (!React.isValidElement<React.ComponentProps<'option'>>(el)) continue;
    const p = el.props;
    if (el.type === 'optgroup') {
      grup.push({ label: p.label ?? '', items: bacaOpsi(p.children).flatMap((g) => g.items) });
      continue;
    }
    const label = teks(p.children);
    const opsi = { value: String(p.value ?? label), label, disabled: p.disabled };
    const akhir = grup.at(-1);
    if (akhir && !akhir.label) akhir.items.push(opsi);
    else grup.push({ label: '', items: [opsi] });
  }
  return grup;
}

/** Lebih dari ini, daftar diberi kotak cari. */
const MAKS_TANPA_CARI = 10;

/**
 * Ditulis seperti select biasa (anak <option>/<optgroup>, onChange dengan e.target.value),
 * ditampilkan sebagai Select atau Combobox shadcn.
 */
export function TrSelect({
  value,
  onChange,
  children,
  invalid,
  className,
  ...props
}: {
  value: string | number | undefined;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
}) {
  const grup = bacaOpsi(children);
  const semua = grup.flatMap((g) => g.items);
  const terpilih = semua.find((o) => o.value === String(value ?? '')) ?? null;
  const ubah = (v: string | null | undefined) => {
    if (v !== null && v !== undefined)
      onChange?.({ target: { value: v } } as React.ChangeEvent<HTMLSelectElement>);
  };
  const pemicu = {
    ...props,
    'data-isian': '',
    'aria-invalid': invalid || undefined,
    className: cn(
      controlCls(invalid),
      'flex cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-100',
      className
    )
  };
  const label = <span className='min-w-0 flex-1 truncate'>{terpilih?.label}</span>;

  if (semua.length > MAKS_TANPA_CARI)
    return (
      <Combobox
        items={grup}
        value={terpilih}
        onValueChange={(o: Opsi | null) => ubah(o?.value)}
        isItemEqualToValue={(a: Opsi, b: Opsi) => a.value === b.value}
      >
        <ComboboxTrigger {...pemicu}>{label}</ComboboxTrigger>
        <ComboboxContent className={cn(panelCls, 'w-auto min-w-(--anchor-width)')}>
          <ComboboxInput showTrigger={false} placeholder='Cari…' aria-label='Cari pilihan' />
          <ComboboxEmpty>Tidak ada yang cocok.</ComboboxEmpty>
          <ComboboxList>
            {(g: Grup) => (
              <ComboboxGroup key={g.label} items={g.items}>
                {g.label && <ComboboxLabel>{g.label}</ComboboxLabel>}
                <ComboboxCollection>
                  {(o: Opsi) => (
                    <ComboboxItem key={o.value} value={o} disabled={o.disabled}>
                      {o.label}
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    );

  return (
    <Select value={terpilih?.value ?? null} onValueChange={ubah} disabled={props.disabled}>
      {/* data-size dikosongkan supaya tinggi bawaan shadcn tidak menimpa className. */}
      <SelectTrigger {...pemicu} data-size=''>
        <SelectValue>{label}</SelectValue>
      </SelectTrigger>
      <SelectContent
        align='start'
        alignItemWithTrigger={false}
        className={cn(panelCls, 'w-auto max-w-(--available-width) min-w-(--anchor-width)')}
      >
        {grup.map((g) => (
          <SelectGroup key={g.label}>
            {g.label && <SelectLabel>{g.label}</SelectLabel>}
            {g.items.map((o) => (
              <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Isian teks bebas dengan dropdown saran; saran hanya membantu, tidak membatasi isian. */
export function SaranInput<T>({
  value,
  onChange,
  items,
  onPilih,
  kunci = String,
  render,
  saringServer,
  open,
  onOpenChange,
  kosong,
  memuat,
  cari,
  invalid,
  className,
  ...props
}: Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'defaultValue'> & {
  value: string;
  onChange: (v: string) => void;
  items: readonly T[];
  /** Tanpa ini, teks saran langsung menjadi isi kotak. */
  onPilih?: (item: T) => void;
  kunci?: (item: T) => string;
  render?: (item: T) => React.ReactNode;
  /** items sudah disaring server; jangan disaring lagi di sini. */
  saringServer?: boolean;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  /** Teks saat tidak ada saran; tanpa ini dropdown disembunyikan. */
  kosong?: string;
  memuat?: boolean;
  /** Ikon kaca pembesar di kiri. */
  cari?: boolean;
  invalid?: boolean;
}) {
  const [buka, setBuka] = React.useState(false);
  const q = value.trim().toLowerCase();
  const bisaHapus = !!value && !props.disabled && !props.readOnly;
  const saran = saringServer
    ? items
    : items.filter((i) => kunci(i).toLowerCase().includes(q) && kunci(i) !== value);
  return (
    <Autocomplete.Root
      items={saran}
      value={value}
      mode='none'
      itemToStringValue={kunci}
      openOnInputClick
      // Dropdown yang terbuka menutup isi halaman dari pembaca layar; jangan terbuka tanpa isi.
      open={(open ?? buka) && (!!kosong || saran.length > 0)}
      onOpenChange={onOpenChange ?? setBuka}
      onValueChange={(v, d) => {
        if (!(onPilih && d.reason === 'item-press')) onChange(v);
      }}
    >
      <div className='relative w-full'>
        {cari && (
          <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
        )}
        <Autocomplete.Input
          autoComplete='off'
          className={cn(controlCls(invalid), cari && 'pl-10', bisaHapus && 'pr-10', className)}
          {...props}
        />
        {memuat ? (
          <Lu.LoaderCircle className='text-ink-3 absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin' />
        ) : (
          bisaHapus && (
            <Autocomplete.Clear
              aria-label='Hapus isian'
              className='text-ink-3 hover:text-ink hover:bg-sunken absolute top-1/2 right-2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full'
            >
              <Lu.X className='size-4' />
            </Autocomplete.Clear>
          )
        )}
      </div>
      <ComboboxContent className={cn(panelCls, 'w-(--anchor-width) min-w-(--anchor-width)')}>
        {kosong && <ComboboxEmpty>{memuat ? 'Mencari…' : kosong}</ComboboxEmpty>}
        <ComboboxList>
          {(item: T) => (
            <ComboboxItem key={kunci(item)} value={item} onClick={() => onPilih?.(item)}>
              {render ? render(item) : kunci(item)}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Autocomplete.Root>
  );
}
