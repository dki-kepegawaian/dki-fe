'use client';

// B2 Rekap Kepegawaian: ringkasan bulan per modul + Unduh rekap (PDF).

import { useMutation, useQuery } from '@tanstack/react-query';
import { parseAsString, useQueryState } from 'nuqs';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ErrorState, PageTitle, Skeleton, TrButton } from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { bulanTahun, rentang, tglPanjang } from '@/lib/format';
import { type StatusTone, statusDef } from '@/lib/status';
import { cn } from '@/lib/utils';
import { ringkasanQuery } from '../api/queries';
import { unduhRekapPdf } from '../api/service';
import { bulanKe, hariIniWib, tglBulan } from './shared';

const WARNA: Record<StatusTone, string> = {
  selesai: 'bg-data-selesai',
  diproses: 'bg-data-diproses',
  eksternal: 'bg-data-diproses',
  menunggu: 'bg-data-menunggu',
  tindakan: 'bg-data-tindakan',
  ditolak: 'bg-data-ditolak',
  draf: 'bg-ink-2'
};

// Urutan & satuan kartu Figma B2. Surat tidak ditampilkan di rekap.
const KARTU: { kode: string; modul: string; satuan: string }[] = [
  { kode: 'cuti', modul: 'cuti', satuan: 'pengajuan' },
  { kode: 'pensiun', modul: 'pensiun', satuan: 'pengajuan' },
  { kode: 'kenaikan_pangkat', modul: 'kenaikan_pangkat', satuan: 'pengajuan' },
  { kode: 'anjab', modul: 'anjab', satuan: 'sekolah' },
  { kode: 'dapodik', modul: 'dapodik', satuan: 'tiket' },
  { kode: 'kinerja', modul: 'kinerja_p3k', satuan: 'penilaian' },
  { kode: 'disiplin', modul: 'disiplin', satuan: 'kasus' }
];

const PILIHAN_BULAN = Array.from({ length: 12 }, (_, i) => bulanKe(-i));

function KartuRekap({
  title,
  modul,
  satuan,
  total,
  selesai,
  perStatus
}: {
  title: string;
  modul: string;
  satuan: string;
  total: number;
  selesai: number;
  perStatus: Record<string, number>;
}) {
  const rows = Object.entries(perStatus)
    .filter(([, n]) => n > 0)
    .map(([st, n]) => ({ st, n, def: statusDef(modul, st) }))
    .toSorted((a, b) => b.n - a.n);
  return (
    <div className='bg-surface border-line flex min-w-0 flex-col gap-3 rounded-[16px] border p-5'>
      <h2 className='text-ink text-sm leading-[1.4] font-semibold'>{title}</h2>
      <p className='flex items-baseline gap-2'>
        <span className='text-ink text-[22px] leading-[1.25] font-semibold'>{total}</span>
        <span className='text-ink-2 text-[13px]'>{satuan}</span>
      </p>
      <p className='text-st-selesai-fg text-[13px] leading-[1.4] font-medium'>
        Selesai {selesai} dari {total}
      </p>
      <div className='bg-sunken flex h-1.5 w-full gap-0.5 overflow-hidden rounded-[3px]'>
        {rows.map((r) => (
          <div
            key={r.st}
            className={cn('h-full rounded-[2px]', WARNA[r.def.tone])}
            style={{ width: `${(r.n / Math.max(total, 1)) * 100}%` }}
          />
        ))}
      </div>
      {rows.length === 0 ? (
        <p className='text-ink-3 text-xs leading-[1.4]'>Belum ada data bulan ini.</p>
      ) : (
        <ul className='flex flex-col gap-1'>
          {rows.map((r) => (
            <li key={r.st} className='flex items-center gap-2 text-xs leading-[1.4]'>
              <span className={cn('size-1.5 shrink-0 rounded-full', WARNA[r.def.tone])} />
              <span className='text-ink-2 flex-1'>{r.def.label}</span>
              <span className='text-ink font-medium'>{r.n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const desimal = (n: number) =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n);

export function RekapView() {
  const { data: me } = useMe();
  const [bulan, setBulan] = useQueryState(
    'bulan',
    parseAsString.withDefault(bulanKe(0)).withOptions({ shallow: true })
  );
  const q = useQuery(ringkasanQuery(bulan));
  const unduh = useMutation({
    mutationFn: () => unduhRekapPdf(bulan),
    onSuccess: () =>
      toast.success('Rekap diunduh', {
        description: `Rekap kepegawaian ${bulanTahun(tglBulan(bulan))}`
      }),
    onError: (e) => toast.error('Rekap gagal diunduh', { description: e.message })
  });

  const r = q.data;
  const kini = bulan === bulanKe(0);
  const awal = tglBulan(bulan);
  const akhirBulan = new Date(awal.getFullYear(), awal.getMonth() + 1, 0, 12);
  const akhir = kini ? new Date(`${hariIniWib()}T12:00:00+07:00`) : akhirBulan;
  const wilayah = me?.sudin_nama
    ? `Sudin Pendidikan ${me.sudin_nama}`
    : (me?.sekolah_nama ?? 'Semua wilayah');

  return (
    <>
      <PageTitle
        title='Rekap kepegawaian'
        description={`${wilayah} · ${kini ? `per ${tglPanjang(akhir)}` : bulanTahun(awal)}`}
        action={
          <>
            <label className='bg-surface border-control text-ink relative inline-flex items-center gap-2 rounded-[10px] border py-2.5 pr-3 pl-3.5 text-sm leading-[1.4] font-medium'>
              <Lu.CalendarDays className='size-4 shrink-0' />
              <span>{bulanTahun(awal)}</span>
              <Lu.ChevronDown className='size-4 shrink-0' />
              <select
                aria-label='Pilih bulan'
                value={bulan}
                onChange={(e) => setBulan(e.target.value)}
                className='absolute inset-0 cursor-pointer opacity-0'
              >
                {PILIHAN_BULAN.map((b) => (
                  <option key={b} value={b}>
                    {bulanTahun(tglBulan(b))}
                  </option>
                ))}
              </select>
            </label>
            <TrButton
              icon={<Lu.Download className='size-4' />}
              loading={unduh.isPending}
              loadingText='Mengunduh…'
              onClick={() => unduh.mutate()}
            >
              Unduh rekap (PDF)
            </TrButton>
          </>
        }
      />

      {q.isError ? (
        <div className='bg-surface border-line rounded-[16px] border'>
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        </div>
      ) : !r ? (
        <div className='grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className='bg-surface border-line flex flex-col gap-4 rounded-[16px] border p-5'
            >
              <Skeleton className='h-2.5 w-24' />
              <Skeleton className='h-5 w-16' />
              <Skeleton className='h-2 w-full' />
              <Skeleton className='h-2 w-3/4' />
            </div>
          ))}
        </div>
      ) : (
        <div className='grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          {KARTU.map((k) => {
            if (k.kode === 'anjab') {
              const a = r.anjab;
              return (
                <KartuRekap
                  key={k.kode}
                  title='Analisis Jabatan'
                  modul='anjab'
                  satuan={k.satuan}
                  total={a?.total ?? 0}
                  selesai={a?.ditetapkan ?? 0}
                  perStatus={a?.per_status ?? {}}
                />
              );
            }
            const m = r.modul.find((x) => x.kode === k.kode);
            return (
              <KartuRekap
                key={k.kode}
                title={m?.label ?? k.kode}
                modul={k.modul}
                satuan={k.satuan}
                total={m?.total ?? 0}
                selesai={m?.selesai ?? 0}
                perStatus={m?.per_status ?? {}}
              />
            );
          })}
          <div className='bg-sunken border-line flex min-w-0 flex-col gap-3 rounded-[14px] border p-5'>
            <h2 className='text-ink text-sm leading-[1.4] font-semibold'>Semua pengajuan</h2>
            <p className='flex items-baseline gap-2'>
              <span className='text-ink text-[22px] leading-[1.25] font-semibold'>
                {r.semua.total}
              </span>
              <span className='text-ink-2 text-[13px]'>{kini ? 'bulan ini' : 'pengajuan'}</span>
            </p>
            <p className='text-st-selesai-fg text-[13px] leading-[1.4] font-medium'>
              Selesai {r.semua.selesai} dari {r.semua.total}
            </p>
            <p className='text-ink-2 text-xs leading-[1.5]'>
              Cuti, Pensiun, Kenaikan Pangkat, Layanan Dapodik, dan Sikap Disiplin. Anjab dan
              Kinerja P3K PW dihitung terpisah.
            </p>
            <p className='text-ink text-xs leading-[1.4]'>
              Rata-rata waktu proses{' '}
              {r.semua.rata_hari === null ? '—' : `${desimal(r.semua.rata_hari)} hari`}
            </p>
          </div>
        </div>
      )}

      <p className='text-ink-2 text-xs leading-[1.4]'>
        Angka dihitung dari pengajuan yang masuk {rentang(awal, akhir)}. Unduhan PDF memuat rincian
        per modul.
      </p>
    </>
  );
}
