'use client';

// Primitif layar Teralur v10. Ukuran diambil dari Figma (px → kelas Tailwind / nilai arbitrer).
// Kartu: bg putih, border line, rounded 14. Judul halaman 22 semibold. Teks isi 13–14.
// Ukuran sengaja lebih rapat dari Figma supaya muat di laptop 1366–1440 px.

import Link from 'next/link';
import * as React from 'react';
import { Lu } from '@/components/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------- Kartu & judul */

export function Panel({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'bg-surface border-line rounded-[16px] border p-5 shadow-[0_1px_2px_rgba(0,34,102,0.04)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** Judul kartu 16 semibold, opsional aksi di kanan (tautan "Lihat semua"). */
export function PanelTitle({
  children,
  sub,
  action,
  className
}: {
  children: React.ReactNode;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex w-full items-center gap-2', className)}>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>{children}</h2>
        {sub && <p className='text-ink-2 text-xs leading-[1.4]'>{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** Judul halaman: 22 semibold + deskripsi 13, aksi di kanan (rata bawah). */
export function PageTitle({
  title,
  description,
  badge,
  action,
  back
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className='flex w-full flex-col gap-3'>
      {back && (
        <Link
          href={back.href}
          className='text-action inline-flex w-fit items-center gap-1.5 text-[13px] font-medium hover:underline'
        >
          <Lu.ArrowLeft className='size-4' />
          {back.label}
        </Link>
      )}
      <div className='flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end'>
        <div className='flex min-w-0 flex-col gap-1 sm:flex-1'>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-ink text-[22px] leading-[1.25] font-semibold'>{title}</h1>
            {badge}
          </div>
          {description && <p className='text-ink-2 text-[13px] leading-[1.4]'>{description}</p>}
        </div>
        {action && <div className='flex flex-wrap items-center gap-2 sm:shrink-0'>{action}</div>}
      </div>
    </div>
  );
}

/** Kartu angka ringkasan (Q1 "Perlu diperiksa 3"). Dengan `onClick`, kartu menjadi pintasan saringan. */
export function StatCard({
  label,
  value,
  hint,
  className,
  active,
  onClick
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const cls = cn(
    'bg-surface border-line flex min-w-0 flex-1 flex-col gap-1 rounded-[16px] border px-5 py-4 text-left shadow-[0_1px_2px_rgba(0,34,102,0.04)]',
    className
  );
  const isi = (
    <>
      <span className='text-ink-2 text-[13px] leading-[1.4]'>{label}</span>
      <span className='text-ink text-[26px] leading-[1.15] font-semibold tracking-[-0.02em] tabular-nums'>
        {value}
      </span>
      {hint && <span className='text-ink-3 text-xs leading-[1.4]'>{hint}</span>}
    </>
  );
  if (!onClick) return <div className={cls}>{isi}</div>;
  return (
    <button
      type='button'
      aria-pressed={!!active}
      onClick={onClick}
      className={cn(
        cls,
        'tekan tekan-kartu focus-visible:ring-focus cursor-pointer outline-none focus-visible:ring-2',
        active
          ? 'border-action bg-selected'
          : 'hover:border-focus/50 hover:shadow-[0_4px_14px_-4px_rgba(0,34,102,0.14)]'
      )}
    >
      {isi}
    </button>
  );
}

/* ---------------------------------------------------------------- Tombol */

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
type BtnSize = 'md' | 'lg' | 'sm';

const BTN_VARIANT: Record<BtnVariant, string> = {
  primary: 'bg-action text-on-action hover:bg-action-hover',
  secondary: 'bg-surface border-line text-ink border hover:bg-sunken',
  ghost: 'text-action hover:bg-selected',
  danger: 'bg-st-ditolak-fg text-white hover:opacity-90',
  dark: 'bg-ink text-on-action hover:opacity-90'
};
const BTN_SIZE: Record<BtnSize, string> = {
  sm: 'gap-1.5 rounded-[8px] px-2.5 py-1 text-[13px]',
  md: 'gap-1.5 rounded-[9px] px-3.5 py-2 text-[13px]',
  lg: 'gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold'
};

export interface TrButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: BtnSize;
  loading?: boolean;
  /** Label saat memuat, mis. "Menyimpan…" (Pustaka state: ikon berputar + kata kerja). */
  loadingText?: string;
  icon?: React.ReactNode;
  pill?: boolean;
}

export const TrButton = React.forwardRef<HTMLButtonElement, TrButtonProps>(function TrButton(
  {
    variant = 'primary',
    size = 'md',
    loading,
    loadingText,
    icon,
    pill,
    className,
    children,
    disabled,
    type = 'button',
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'tekan focus-visible:ring-focus inline-flex shrink-0 cursor-pointer items-center justify-center leading-[1.4] font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        BTN_VARIANT[variant],
        BTN_SIZE[size],
        pill && 'rounded-full',
        className
      )}
      {...props}
    >
      {loading ? <Lu.LoaderCircle className='size-4 animate-spin' /> : icon}
      {loading && loadingText ? loadingText : children}
    </button>
  );
});

/** Tautan aksi baris tabel: "Tinjau ›" (13 medium, warna aksi). */
export function RowLink({
  href,
  children,
  onClick
}: {
  href?: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  const cls =
    'text-action inline-flex shrink-0 items-center gap-1 px-1 py-1.5 text-[13px] leading-[1.4] font-medium whitespace-nowrap hover:underline';
  const inner = (
    <>
      {children}
      <Lu.ChevronRight className='size-3.5 transition-transform duration-150 ease-out group-hover/baris:translate-x-0.5' />
    </>
  );
  if (href)
    return (
      <Link href={href} className={cls} data-row-link=''>
        {inner}
      </Link>
    );
  return (
    <button type='button' onClick={onClick} className={cn(cls, 'cursor-pointer')}>
      {inner}
    </button>
  );
}

/* ---------------------------------------------------------------- Filter chip */

export interface ChipOption<V extends string = string> {
  value: V;
  label: string;
  count?: number;
}

/**
 * Saringan daftar. Sampai 4 pilihan tampil sebagai satu kontrol bersegmen; lebih dari itu
 * diringkas menjadi satu tombol "Status: Semua" berisi menu, supaya tidak berderet panjang.
 */
export function FilterChips<V extends string>({
  options,
  value,
  onChange,
  className,
  label = 'Status',
  menu = options.length > 4
}: {
  options: ChipOption<V>[];
  value: V;
  onChange: (v: V) => void;
  className?: string;
  /** Awalan tombol menu, mis. "Status" atau "Peran". */
  label?: string;
  /** Paksa bentuk menu bila jumlah pilihan berubah sesudah data dimuat. */
  menu?: boolean;
}) {
  if (menu) {
    const pilih = options.find((o) => o.value === value) ?? options[0];
    const tersaring = pilih !== options[0];
    return (
      <div className={cn('flex min-w-0 items-center', className)}>
        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              'text-ink focus-visible:ring-focus tekan inline-flex h-9 max-w-full cursor-pointer items-center gap-2 rounded-[9px] border px-3 text-[13px] font-medium outline-none focus-visible:ring-2',
              tersaring ? 'bg-selected border-action' : 'bg-surface border-line hover:bg-sunken'
            )}
          >
            <Lu.ListFilter className='text-ink-2 size-4 shrink-0' />
            <span className='truncate'>
              {label}: {pilih?.label}
            </span>
            {pilih?.count !== undefined && (
              <span className='text-ink-2 font-normal tabular-nums'>{pilih.count}</span>
            )}
            <Lu.ChevronDown className='text-ink-2 size-4 shrink-0' />
          </DropdownMenuTrigger>
          <DropdownMenuContent className='w-60 p-1.5'>
            <DropdownMenuRadioGroup value={value} onValueChange={(v) => onChange(v as V)}>
              {options.map((o) => (
                <DropdownMenuRadioItem
                  key={o.value}
                  value={o.value}
                  closeOnClick
                  className='text-ink cursor-pointer py-1.5 pl-2.5 text-[13px]'
                >
                  <span className='min-w-0 flex-1 truncate'>{o.label}</span>
                  {o.count !== undefined && (
                    <span className='text-ink-2 text-xs tabular-nums'>{o.count}</span>
                  )}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }
  return (
    <div className={cn('flex min-w-0 items-center', className)}>
      <div
        className='bg-sunken relative flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[10px] p-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
        role='tablist'
        aria-label={label}
      >
        <AlasSegmen kunci={`${value}|${options.map((o) => `${o.label}${o.count ?? ''}`).join()}`} />
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type='button'
              role='tab'
              aria-selected={active}
              onClick={() => onChange(o.value)}
              className={cn(
                'focus-visible:ring-focus relative inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[7px] px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2',
                active ? 'text-action' : 'text-ink-2 hover:text-ink'
              )}
            >
              {o.label}
              {o.count !== undefined && (
                <span className='text-ink-2 text-xs font-normal tabular-nums'>{o.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Alas putih segmen aktif. Bergeser ke pilihan baru sehingga perpindahannya terbaca. */
function AlasSegmen({ kunci }: { kunci: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    const alas = ref.current;
    const wadah = alas?.parentElement;
    if (!alas || !wadah) return;
    const ukur = () => {
      const t = wadah.querySelector<HTMLElement>('[aria-selected=true]');
      if (!t) return;
      const kanan = wadah.scrollWidth - t.offsetLeft - t.offsetWidth;
      alas.style.width = `${wadah.scrollWidth}px`;
      alas.style.clipPath = `inset(3px ${kanan}px 3px ${t.offsetLeft}px round 7px)`;
    };
    ukur();
    const pantau = new ResizeObserver(ukur);
    pantau.observe(wadah);
    return () => pantau.disconnect();
  }, [kunci]);
  return (
    <span
      ref={ref}
      aria-hidden
      className='bg-surface pointer-events-none absolute inset-y-0 left-0 transition-[clip-path] duration-200 ease-out motion-reduce:transition-none'
    />
  );
}

/* ---------------------------------------------------------------- Tabel */

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  /** Lebar ideal (px) atau 'flex'. Kolom menyusut bersama di layar sempit; lihat `ukuranKolom`. */
  width?: number | 'flex';
  align?: 'left' | 'right';
  cell: (row: T, index: number) => React.ReactNode;
}

/**
 * Lebar kolom = perbandingan, bukan angka mati, supaya kolom aksi di kanan tidak terdorong
 * keluar layar. Tabel baru bergulir bila ruangnya kurang dari jumlah `min` semua kolom.
 */
function ukuranKolom<T>(c: Column<T>): { min: number; style: React.CSSProperties } {
  const kanan = c.align === 'right';
  if (typeof c.width === 'number' && c.width <= 120)
    return { min: c.width, style: { flex: `0 0 ${c.width}px` } };
  const ideal = typeof c.width === 'number' ? c.width : kanan ? 120 : 200;
  const min = Math.round(kanan ? ideal : ideal <= 240 ? ideal * 0.9 : ideal * 0.7);
  return { min, style: { flex: `${ideal} 1 0px`, minWidth: min } };
}

/** Klik di mana saja pada baris membuka tautan baris itu; tautannya tetap untuk keyboard. */
function klikBaris(e: React.MouseEvent<HTMLElement>) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
  if ((e.target as HTMLElement).closest('a, button, input, select, textarea, label')) return;
  if (window.getSelection()?.toString()) return;
  e.currentTarget.querySelector<HTMLAnchorElement>('a[data-row-link]')?.click();
}

/** Tabel Teralur: kepala menempel ke tepi kartu, baris dipisah satu garis tipis. */
export function TrTable<T>({
  columns,
  rows,
  rowKey,
  footer,
  loading,
  empty,
  className,
  bare
}: {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T, i: number) => string;
  footer?: React.ReactNode;
  loading?: boolean;
  empty?: React.ReactNode;
  className?: string;
  /** Tanpa bingkai kartu (dipakai di dalam Panel). */
  bare?: boolean;
}) {
  const ukuran = columns.map(ukuranKolom);
  // Tepi baris sejajar dengan tepi isi kartu; di dalam Panel cukup sedikit ruang untuk sorotan.
  const tepi = bare ? 'px-2' : 'px-5';
  const minWidth = ukuran.reduce((a, u) => a + u.min, bare ? 16 : 40);

  const body = (
    <div className='w-full overflow-x-auto'>
      <div className='flex w-full flex-col' role='table' style={{ minWidth }}>
        <div
          className={cn(
            'border-line flex items-center border-b py-2.5',
            tepi,
            !bare && 'bg-canvas'
          )}
          role='row'
        >
          {columns.map((c, k) => (
            <div
              key={c.key}
              role='columnheader'
              style={ukuran[k].style}
              className={cn(
                'text-ink-2 flex items-center pr-3 text-xs leading-[1.4] font-medium',
                c.align === 'right' && 'justify-end pr-0'
              )}
            >
              {c.header}
            </div>
          ))}
        </div>
        {loading ? (
          <SkeletonRows columns={columns.length} />
        ) : rows && rows.length > 0 ? (
          rows.map((r, i) => (
            // Papan ketik memakai tautan di dalam baris; klik baris hanya tambahan untuk tetikus.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <div
              key={rowKey(r, i)}
              role='row'
              onClick={klikBaris}
              className={cn(
                'group/baris border-line has-[a[data-row-link]]:hover:bg-selected/45 flex items-center border-b py-3 transition-colors duration-100 last:border-b-0 has-[a[data-row-link]]:cursor-pointer',
                tepi
              )}
            >
              {columns.map((c, k) => (
                <div
                  key={c.key}
                  role='cell'
                  style={ukuran[k].style}
                  className={cn(
                    'text-ink flex items-center pr-3 text-[13px] leading-[1.4]',
                    c.align === 'right' && 'justify-end pr-0'
                  )}
                >
                  {c.cell(r, i)}
                </div>
              ))}
            </div>
          ))
        ) : (
          empty
        )}
      </div>
    </div>
  );

  if (bare)
    return (
      <div className={cn('-mx-2 flex w-[calc(100%+1rem)] flex-col', className)}>
        {body}
        {footer && <div className='border-line border-t px-2 pt-3'>{footer}</div>}
      </div>
    );

  return (
    <div
      className={cn(
        'bg-surface border-line flex w-full flex-col overflow-hidden rounded-[16px] border shadow-[0_1px_2px_rgba(0,34,102,0.04)]',
        className
      )}
    >
      {body}
      {footer && <div className='border-line border-t px-5 py-3'>{footer}</div>}
    </div>
  );
}

/** Sel orang: nama 13–14 medium + keterangan 12 sekunder. */
export function PersonCell({
  name,
  sub,
  large
}: {
  name: React.ReactNode;
  sub?: React.ReactNode;
  large?: boolean;
}) {
  return (
    <div className='flex min-w-0 flex-col gap-0.5 leading-[1.4]'>
      <p className={cn('text-ink font-medium', large ? 'text-sm' : 'text-[13px]')}>{name}</p>
      {sub && <p className='text-ink-2 text-xs'>{sub}</p>}
    </div>
  );
}

export function TableFooter({ children }: { children: React.ReactNode }) {
  return <p className='text-ink-3 text-xs leading-[1.4]'>{children}</p>;
}

/** Kaki tabel + navigasi halaman sederhana. */
export function Pager({
  page,
  maxPage,
  total,
  shown,
  onPage,
  note
}: {
  page: number;
  maxPage: number;
  total: number;
  shown: number;
  onPage: (p: number) => void;
  note?: string;
}) {
  return (
    <div className='flex w-full flex-wrap items-center gap-3'>
      <TableFooter>
        Menampilkan {shown} dari {total}
        {note ? ` · ${note}` : ''}
      </TableFooter>
      <div className='flex-1' />
      {maxPage > 1 && (
        <div className='flex items-center gap-2'>
          <TrButton
            variant='secondary'
            size='sm'
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            icon={<Lu.ChevronLeft className='size-3.5' />}
          >
            Sebelumnya
          </TrButton>
          <span className='text-ink-2 text-xs'>
            {page} / {maxPage}
          </span>
          <TrButton
            variant='secondary'
            size='sm'
            disabled={page >= maxPage}
            onClick={() => onPage(page + 1)}
          >
            Berikutnya
            <Lu.ChevronRight className='size-3.5' />
          </TrButton>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- State (Pustaka state) */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('bg-sunken animate-pulse rounded-full', className)} />;
}

export function SkeletonRows({ columns = 4, rows = 4 }: { columns?: number; rows?: number }) {
  return (
    <div role='status' aria-label='Memuat' className='flex flex-col'>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className='border-line flex items-center gap-6 border-b px-5 py-4 last:border-b-0'
        >
          <div className='flex w-[200px] flex-col gap-2'>
            <Skeleton className='h-2.5 w-[180px]' />
            <Skeleton className='h-2 w-[110px]' />
          </div>
          {Array.from({ length: Math.max(columns - 2, 1) }).map((__, j) => (
            <Skeleton key={j} className='h-2.5 w-[110px]' />
          ))}
          <div className='flex-1' />
          <Skeleton className='h-2.5 w-[60px]' />
        </div>
      ))}
    </div>
  );
}

/** Daftar kosong: ikon dalam lingkaran abu, satu kalimat, satu aksi. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-6 py-8 text-center', className)}>
      <div className='bg-sunken text-ink-2 flex size-10 items-center justify-center rounded-full'>
        {icon ?? <Lu.Inbox className='size-5' />}
      </div>
      <p className='text-ink text-sm leading-[1.4] font-semibold'>{title}</p>
      {description && (
        <p className='text-ink-2 max-w-[360px] text-[13px] leading-[1.5]'>{description}</p>
      )}
      {action && <div className='pt-2'>{action}</div>}
    </div>
  );
}

/** Galat halaman: lingkaran merah + Coba lagi. */
export function ErrorState({
  title = 'Gagal memuat data',
  message = 'Koneksi ke server terputus. Data Anda tidak hilang.',
  onRetry
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className='flex flex-col items-center gap-2 px-6 py-8 text-center'>
      <div className='bg-st-ditolak-bg text-st-ditolak-fg flex size-10 items-center justify-center rounded-full'>
        <Lu.CircleAlert className='size-5' />
      </div>
      <p className='text-ink text-sm font-semibold'>{title}</p>
      <p className='text-ink-2 max-w-[360px] text-[13px] leading-[1.5]'>{message}</p>
      {onRetry && (
        <TrButton size='sm' onClick={onRetry} icon={<Lu.RefreshCw className='size-3.5' />}>
          Coba lagi
        </TrButton>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Isian formulir */

export function FieldLabel({
  children,
  required,
  htmlFor,
  id
}: {
  children: React.ReactNode;
  required?: boolean;
  htmlFor?: string;
  id?: string;
}) {
  return (
    <label id={id} htmlFor={htmlFor} className='text-ink text-[13px] leading-[1.4] font-medium'>
      {children}
      {required && <span className='text-st-ditolak-fg'> *</span>}
    </label>
  );
}

export function FieldError({ children, id }: { children?: React.ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p
      id={id}
      role='alert'
      className='text-st-ditolak-fg flex items-center gap-1.5 text-xs leading-[1.4]'
    >
      <Lu.CircleAlert className='size-3.5 shrink-0' />
      {children}
    </p>
  );
}

export function FieldHint({ children, id }: { children?: React.ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} className='text-ink-3 text-xs leading-[1.4]'>
      {children}
    </p>
  );
}

export const controlCls = (invalid?: boolean) =>
  cn(
    'bg-surface text-ink placeholder:text-ink-3 w-full rounded-[10px] border px-3.5 py-2.5 text-sm leading-[1.4] outline-none transition-colors disabled:bg-sunken disabled:text-ink-2',
    'focus:border-focus focus:ring-focus focus:ring-1',
    invalid ? 'border-st-ditolak-fg' : 'border-control'
  );

export function Field({
  label,
  required,
  error,
  hint,
  children,
  className
}: {
  label?: React.ReactNode;
  required?: boolean;
  error?: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const uid = React.useId();
  const [idIsian, setIdIsian] = React.useState<string>();
  const idLabel = `${uid}-label`;
  const idKet = `${uid}-ket`;
  const adaKet = !!(error || hint);
  const galat = !!error;

  // Isian bisa berada di dalam komponen apa pun, jadi label dan galat dihubungkan lewat DOM.
  // Tanpa isian teks (unggah berkas, kartu pilihan), pembungkusnya menjadi grup berlabel.
  React.useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(
      'input:not([type=file]):not([type=hidden]), select, textarea'
    );
    if (el && !el.id) el.id = `${uid}-isian`;
    setIdIsian(el?.id);
    if (!el) return;
    if (adaKet) el.setAttribute('aria-describedby', idKet);
    else if (el.getAttribute('aria-describedby') === idKet) el.removeAttribute('aria-describedby');
    if (galat) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  });

  return (
    <div
      ref={ref}
      role={label && !idIsian ? 'group' : undefined}
      aria-labelledby={label && !idIsian ? idLabel : undefined}
      className={cn('flex w-full flex-col gap-1.5', className)}
    >
      {label && (
        <FieldLabel id={idLabel} htmlFor={idIsian} required={required}>
          {label}
        </FieldLabel>
      )}
      {children}
      {error ? (
        <FieldError id={idKet}>{error}</FieldError>
      ) : (
        <FieldHint id={idKet}>{hint}</FieldHint>
      )}
    </div>
  );
}

export const TrInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(function TrInput({ className, invalid, ...props }, ref) {
  return <input ref={ref} className={cn(controlCls(invalid), className)} {...props} />;
});

export const TrTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function TrTextarea({ className, invalid, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={props.rows ?? 4}
      className={cn(controlCls(invalid), 'resize-y', className)}
      {...props}
    />
  );
});

export const TrSelect = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }
>(function TrSelect({ className, invalid, children, ...props }, ref) {
  return (
    <div className='relative w-full'>
      <select
        ref={ref}
        className={cn(controlCls(invalid), 'cursor-pointer appearance-none pr-10', className)}
        {...props}
      >
        {children}
      </select>
      <Lu.ChevronDown className='text-ink-2 pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2' />
    </div>
  );
});

export function TrCheckbox({
  checked,
  onChange,
  label,
  disabled
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className='text-ink-2 flex cursor-pointer items-start gap-2 text-[13px] leading-[1.4]'>
      <input
        type='checkbox'
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className='accent-action border-control mt-px size-4 shrink-0 cursor-pointer rounded-[5px]'
      />
      <span>{label}</span>
    </label>
  );
}

/** Tombol panah memindahkan pilihan di dalam radiogroup (pola WAI-ARIA). */
export function panahRadio(e: React.KeyboardEvent<HTMLElement>) {
  const arah = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (!arah) return;
  const semua = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]:not(:disabled)')];
  const i = semua.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  e.preventDefault();
  const tuju = semua[(i + arah + semua.length) % semua.length];
  tuju.focus();
  tuju.click();
}

/** Pilihan radio berbentuk kartu (keputusan, jenis, dsb.). */
export function ChoiceCards<V extends string>({
  options,
  value,
  onChange,
  className
}: {
  options: { value: V; label: React.ReactNode; description?: React.ReactNode }[];
  value: V | undefined;
  onChange: (v: V) => void;
  className?: string;
}) {
  return (
    <div
      className={cn('flex flex-col gap-2', className)}
      role='radiogroup'
      tabIndex={-1}
      onKeyDown={panahRadio}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type='button'
            role='radio'
            aria-checked={active}
            tabIndex={active || (!value && o === options[0]) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex w-full cursor-pointer items-start gap-3 rounded-[10px] border px-3.5 py-2.5 text-left transition-colors',
              active ? 'border-action bg-selected' : 'border-line bg-surface hover:bg-sunken'
            )}
          >
            <span
              className={cn(
                'mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border-2',
                active ? 'border-action' : 'border-control'
              )}
            >
              {active && <span className='bg-action size-2 rounded-full' />}
            </span>
            <span className='flex flex-col gap-0.5'>
              <span className='text-ink text-sm leading-[1.4] font-medium'>{o.label}</span>
              {o.description && (
                <span className='text-ink-2 text-xs leading-[1.4]'>{o.description}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- Berkas */

export function formatSize(bytes?: number): string {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

/** Baris berkas: ikon dokumen, nama, keterangan, aksi (Lihat/Unduh/Ganti). */
export function FileRow({
  name,
  meta,
  action,
  tone = 'default',
  className
}: {
  name: React.ReactNode;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  tone?: 'default' | 'error' | 'ok';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex w-full items-center gap-3 rounded-[10px] border px-3.5 py-2.5',
        tone === 'error' ? 'border-st-ditolak-fg' : 'border-line',
        className
      )}
    >
      <div className='bg-sunken text-ink-2 flex size-8 shrink-0 items-center justify-center rounded-[8px]'>
        <Lu.FileText className='size-4' />
      </div>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
        <p className='text-ink truncate text-sm font-medium'>{name}</p>
        {meta && <p className='text-ink-2 truncate text-xs'>{meta}</p>}
      </div>
      {action}
    </div>
  );
}

/** Pemilih berkas: kotak putus-putus atau baris berkas terpilih. */
export function FilePicker({
  file,
  onChange,
  accept = '.pdf,.jpg,.jpeg,.png',
  hint = 'PDF, JPG, atau PNG · maks 10 MB',
  label = 'Pilih berkas',
  invalid,
  disabled
}: {
  file: File | null | undefined;
  onChange: (f: File | null) => void;
  accept?: string;
  hint?: string;
  label?: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type='file'
      accept={accept}
      className='hidden'
      disabled={disabled}
      onChange={(e) => {
        onChange(e.target.files?.[0] ?? null);
        e.target.value = '';
      }}
    />
  );
  if (file)
    return (
      <>
        {input}
        <FileRow
          name={file.name}
          meta={formatSize(file.size)}
          tone={invalid ? 'error' : 'default'}
          action={
            <div className='flex items-center gap-1'>
              <TrButton variant='ghost' size='sm' onClick={() => ref.current?.click()}>
                Ganti
              </TrButton>
              <button
                type='button'
                aria-label='Hapus berkas'
                onClick={() => onChange(null)}
                className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
              >
                <Lu.X className='size-4' />
              </button>
            </div>
          }
        />
      </>
    );
  return (
    <>
      {input}
      <button
        type='button'
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={cn(
          'bg-surface hover:bg-sunken flex w-full cursor-pointer items-center gap-3 rounded-[10px] border border-dashed px-3.5 py-2.5 text-left transition-colors',
          invalid ? 'border-st-ditolak-fg' : 'border-control'
        )}
      >
        <div className='bg-selected text-action flex size-8 shrink-0 items-center justify-center rounded-[8px]'>
          <Lu.Upload className='size-4' />
        </div>
        <div className='flex flex-col leading-[1.4]'>
          <span className='text-action text-sm font-medium'>{label}</span>
          <span className='text-ink-3 text-xs'>{hint}</span>
        </div>
      </button>
    </>
  );
}

/* ---------------------------------------------------------------- Panel samping */

/** Panel "Ringkasan": daftar label (12 sekunder) + nilai (14 medium). */
export function SummaryPanel({
  title = 'Ringkasan',
  items,
  children,
  className
}: {
  title?: string;
  items: { label: React.ReactNode; value: React.ReactNode }[];
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Panel className={cn('flex flex-col gap-3.5 p-4', className)}>
      <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>{title}</h2>
      <dl className='flex flex-col gap-3.5'>
        {items.map((it, i) => (
          <div key={i} className='flex flex-col gap-0.5 leading-[1.4]'>
            <dt className='text-ink-2 text-xs'>{it.label}</dt>
            <dd className='text-ink text-sm font-medium'>{it.value || '—'}</dd>
          </div>
        ))}
      </dl>
      {children}
    </Panel>
  );
}

export interface ProgressStep {
  label: React.ReactNode;
  note?: React.ReactNode;
  state: 'done' | 'current' | 'todo';
}

/** Panel "Progres": centang hijau (selesai), nomor aksi (sekarang), lingkaran abu (belum). */
export function ProgressPanel({
  title = 'Progres',
  steps,
  className
}: {
  title?: string;
  steps: ProgressStep[];
  className?: string;
}) {
  return (
    <Panel className={cn('flex flex-col gap-3.5 p-4', className)}>
      <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>{title}</h2>
      <ol className='flex flex-col gap-3.5'>
        {steps.map((s, i) => (
          <li key={i} className='flex items-start gap-3'>
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                s.state === 'done' && 'bg-st-selesai-bg text-st-selesai-fg',
                s.state === 'current' && 'bg-action text-on-action',
                s.state === 'todo' && 'bg-sunken text-ink-3'
              )}
            >
              {s.state === 'done' ? <Lu.Check className='size-3.5' strokeWidth={2.5} /> : i + 1}
            </span>
            <span className='flex flex-col leading-[1.4]'>
              <span
                className={cn(
                  'text-sm',
                  s.state === 'current' ? 'text-ink font-semibold' : 'text-ink font-medium',
                  s.state === 'todo' && 'text-ink-3 font-normal'
                )}
              >
                {s.label}
              </span>
              {s.note && <span className='text-ink-2 text-xs'>{s.note}</span>}
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** Kotak info (catatan biru/kuning/abu) dengan ikon. */
export function Callout({
  tone = 'info',
  title,
  children,
  icon,
  className
}: {
  tone?: 'info' | 'warning' | 'neutral' | 'error' | 'success';
  title?: React.ReactNode;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  const toneCls = {
    info: 'bg-st-diproses-bg text-st-diproses-fg',
    warning: 'bg-st-tindakan-bg text-st-tindakan-fg',
    neutral: 'bg-sunken text-ink-2',
    error: 'bg-st-ditolak-bg text-st-ditolak-fg',
    success: 'bg-st-selesai-bg text-st-selesai-fg'
  }[tone];
  const DefaultIcon = {
    info: Lu.Info,
    warning: Lu.CircleAlert,
    neutral: Lu.Info,
    error: Lu.CircleAlert,
    success: Lu.CircleCheck
  }[tone];
  return (
    <div
      className={cn(
        'flex w-full items-start gap-2.5 rounded-[10px] px-3.5 py-3',
        toneCls,
        className
      )}
    >
      <span className='mt-0.5 shrink-0'>{icon ?? <DefaultIcon className='size-4' />}</span>
      <div className='flex flex-col gap-0.5 text-[13px] leading-[1.5]'>
        {title && <p className='font-semibold'>{title}</p>}
        {children && <div className={cn(title && 'opacity-90')}>{children}</div>}
      </div>
    </div>
  );
}

/** Baris label–nilai di dalam kartu (data akun, detail pengajuan). */
export function InfoGrid({
  items,
  columns = 2,
  className
}: {
  items: { label: React.ReactNode; value: React.ReactNode }[];
  columns?: 1 | 2 | 3;
  className?: string;
}) {
  return (
    <dl
      className={cn(
        'grid gap-x-6 gap-y-4',
        columns === 1 && 'grid-cols-1',
        columns === 2 && 'grid-cols-1 sm:grid-cols-2',
        columns === 3 && 'grid-cols-1 sm:grid-cols-3',
        className
      )}
    >
      {items.map((it, i) => (
        <div key={i} className='flex flex-col gap-0.5 leading-[1.4]'>
          <dt className='text-ink-2 text-xs'>{it.label}</dt>
          <dd className='text-ink text-sm font-medium break-words'>{it.value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Tata letak detail: kolom utama + kolom samping 340px (Ringkasan, Progres). */
export function DetailLayout({ main, aside }: { main: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div className='flex w-full flex-col items-start gap-4 xl:flex-row'>
      <div className='flex w-full min-w-0 flex-1 flex-col gap-4'>{main}</div>
      <aside className='flex w-full shrink-0 flex-col gap-4 xl:w-[300px]'>{aside}</aside>
    </div>
  );
}

/** Tata letak isi halaman . */
export function PageBody({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex w-full flex-col gap-4 px-4 pt-1 pb-8 md:px-6', className)}>
      {children}
    </div>
  );
}
