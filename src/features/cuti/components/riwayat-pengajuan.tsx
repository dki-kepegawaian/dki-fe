import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import { Panel, PanelTitle } from '@/components/teralur/ui';
import { tglJam } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Cuti } from '../api/types';
import { POSISI_CUTI, kejadianCuti } from '../utils';

/** Posisi pengajuan sekarang (siapa ditunggu, apa langkahnya), lalu kejadian dari yang terbaru. */
export function RiwayatPengajuan({ cuti: c, operator }: { cuti: Cuti; operator: boolean }) {
  const kini = POSISI_CUTI[c.status];
  const giliranAnda = operator && kini.pihak === 'Sekolah';
  const Ikon = giliranAnda ? Lu.CircleAlert : kini.pihak ? Lu.Clock3 : Lu.Check;
  const riwayat = [...(c.riwayat ?? [])].reverse();
  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle>Riwayat</PanelTitle>
      <ol className='flex flex-col'>
        <Butir
          sambung={riwayat.length > 0}
          penanda={
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full',
                giliranAnda
                  ? 'bg-st-tindakan-bg text-st-tindakan-fg'
                  : kini.pihak
                    ? 'bg-action text-on-action'
                    : 'bg-st-selesai-bg text-st-selesai-fg'
              )}
            >
              <Ikon className='size-3.5' />
            </span>
          }
        >
          <div
            className={cn(
              'flex flex-col gap-1 rounded-[10px] px-3.5 py-3',
              giliranAnda ? 'bg-st-tindakan-bg' : 'bg-sunken'
            )}
          >
            <p className='text-ink-2 text-xs font-medium'>
              {giliranAnda
                ? 'Giliran Anda'
                : kini.pihak
                  ? `Sekarang menunggu ${kini.pihak === 'Sekolah' ? 'sekolah' : 'Sudin'}`
                  : 'Tidak ada yang ditunggu'}
            </p>
            <p className='text-ink text-sm font-semibold'>{kini.judul}</p>
            <p className='text-ink text-[13px]'>{kini.langkah}</p>
          </div>
        </Butir>
        {riwayat.map((h, i) => (
          <Butir
            key={h.created_at + h.ke_status}
            sambung={i < riwayat.length - 1}
            penanda={<span className='bg-line my-1.5 size-3 rounded-full' />}
          >
            <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
              <p className='text-ink text-sm font-medium'>{kejadianCuti(h)}</p>
              <StatusBadge modul='cuti' status={h.ke_status} />
            </div>
            <p className='text-ink-2 text-xs'>
              {tglJam(h.created_at)}
              {h.oleh_nama ? ` · ${h.oleh_nama}` : ''}
            </p>
            {h.catatan && <p className='text-ink text-[13px]'>Catatan: {h.catatan}</p>}
          </Butir>
        ))}
      </ol>
    </Panel>
  );
}

function Butir({
  penanda,
  sambung,
  children
}: {
  penanda: React.ReactNode;
  sambung: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className='flex gap-3'>
      <div className='flex w-6 shrink-0 flex-col items-center'>
        {penanda}
        {sambung && <span className='bg-line w-px flex-1' />}
      </div>
      <div className={cn('flex min-w-0 flex-1 flex-col gap-1 leading-[1.4]', sambung && 'pb-5')}>
        {children}
      </div>
    </li>
  );
}
