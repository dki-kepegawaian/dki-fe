'use client';

// Unggah ulang berkas tidak valid (operator, status perlu_perbaikan). Acuan: P6 "Unggah ulang n berkas",
// P2 (baris unggah), M3 (mobile).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import {
  DetailLayout,
  ErrorState,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  Skeleton,
  SummaryPanel,
  TrButton
} from '@/components/teralur/ui';
import { pensiunDetailQuery, pensiunKeys } from '../api/queries';
import { perbaikiPensiun } from '../api/service';
import type { Pensiun } from '../api/types';
import { UnggahSlot, useUnggahBerkas } from './berkas-unggah';
import {
  BerkasCard,
  KelompokTitle,
  kelompokkan,
  LihatButton,
  LinkButton,
  lihatDokumen,
  pangkatGol,
  pesanGalat,
  progresOperator,
  tmtLabel
} from './shared';

function FormPerbaikan({ p }: { p: Pensiun }) {
  const router = useRouter();
  const qc = useQueryClient();
  const berkas = p.berkas ?? [];
  const salah = berkas.filter((b) => b.valid === false);
  const { slots, pick, ids, uploading } = useUnggahBerkas();
  const diganti = salah.filter((b) => ids[b.jenis]).length;
  const siap = diganti === salah.length && salah.length > 0 && !uploading;

  const kirim = useMutation({
    mutationFn: () => perbaikiPensiun(p.id, ids),
    onSuccess: (hasil) => {
      qc.setQueryData(pensiunKeys.detail(p.id), hasil);
      qc.invalidateQueries({ queryKey: pensiunKeys.all });
      toast.success('Perbaikan terkirim ke Sudin', {
        description: `${p.nomor} · ${p.pendidik?.nama ?? ''}`
      });
      router.push('/dashboard/pensiun');
    },
    onError: (e) => toast.error('Perbaikan gagal dikirim', { description: pesanGalat(e) })
  });

  if (p.status !== 'perlu_perbaikan')
    return (
      <>
        <PageTitle
          back={{
            href: '/dashboard/pensiun',
            label: 'Kembali ke status pensiun'
          }}
          title='Berkas pensiun'
          badge={<StatusBadge modul='pensiun' status={p.status} />}
          description={`${p.nomor} · ${p.pendidik?.nama ?? ''}`}
        />
        <Panel>
          <ErrorState
            title='Tidak ada berkas yang perlu diperbaiki'
            message='Pengajuan ini tidak sedang menunggu perbaikan dari sekolah.'
          />
        </Panel>
      </>
    );

  return (
    <>
      <PageTitle
        back={{
          href: '/dashboard/pensiun',
          label: 'Kembali ke status pensiun'
        }}
        title={`Unggah ulang ${salah.length} berkas`}
        badge={<StatusBadge modul='pensiun' status={p.status} />}
        description={`${p.nomor} · ${p.pendidik?.nama ?? ''}`}
      />
      <DetailLayout
        main={
          <Panel className='flex flex-col gap-4 p-5'>
            <div className='flex flex-col gap-3'>
              <PanelTitle
                action={
                  <span className='bg-selected text-action rounded-full px-2.5 py-1 text-xs leading-[1.4] font-semibold'>
                    {berkas.length - salah.length + diganti} dari {berkas.length} berkas siap
                  </span>
                }
              >
                Berkas pengajuan
              </PanelTitle>
              <div className='bg-sunken h-1.5 w-full overflow-hidden rounded-full'>
                <div
                  className='bg-action h-full rounded-full transition-[width]'
                  style={{
                    width: `${((berkas.length - salah.length + diganti) / Math.max(berkas.length, 1)) * 100}%`
                  }}
                />
              </div>
            </div>
            {kelompokkan(berkas).map((g) => (
              <div key={g.kelompok} className='flex flex-col gap-2.5'>
                <KelompokTitle nama={g.kelompok} jumlah={g.items.length} />
                {g.items.map(({ item: b }) =>
                  b.valid === false ? (
                    <div key={b.jenis} className='flex flex-col gap-1.5'>
                      <UnggahSlot
                        label={b.label}
                        slot={slots[b.jenis]}
                        onPick={(f) => pick(b.jenis, f)}
                        existing={
                          <span className='text-st-ditolak-fg'>Tidak valid: {b.catatan}</span>
                        }
                      />
                      {slots[b.jenis]?.dok && (
                        <p className='text-ink-3 pl-1 text-xs'>
                          Menggantikan {b.dokumen?.nama_asli}
                        </p>
                      )}
                    </div>
                  ) : (
                    <BerkasCard
                      key={b.jenis}
                      title={b.label}
                      meta={b.dokumen ? `${b.dokumen.nama_asli} · PDF` : undefined}
                      action={
                        <div className='flex items-center gap-2'>
                          {b.valid === true && <Badge tone='selesai'>Valid</Badge>}
                          {b.dokumen && <LihatButton onClick={() => lihatDokumen(b.dokumen!)} />}
                        </div>
                      }
                    />
                  )
                )}
              </div>
            ))}
            <div className='border-line flex flex-wrap items-center gap-3 border-t pt-4'>
              {!siap && (
                <p className='text-st-tindakan-fg flex flex-1 items-center gap-1.5 text-xs leading-[1.4]'>
                  <Lu.CircleAlert className='size-3.5 shrink-0' />
                  {uploading
                    ? 'Tunggu hingga semua berkas selesai diunggah.'
                    : `Unggah ulang ${salah.length - diganti} berkas tidak valid untuk mengirim perbaikan.`}
                </p>
              )}
              <div className='flex-1' />
              <LinkButton href='/dashboard/pensiun' variant='secondary'>
                Batal
              </LinkButton>
              <TrButton
                disabled={!siap}
                loading={kirim.isPending}
                loadingText='Mengirim…'
                icon={<Lu.Send className='size-4' />}
                onClick={() => kirim.mutate()}
              >
                Kirim perbaikan
              </TrButton>
            </div>
          </Panel>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Nama', value: p.pendidik?.nama },
                { label: 'Pangkat/gol.', value: pangkatGol(p.pendidik) },
                { label: 'TMT pensiun', value: tmtLabel(p, true) }
              ]}
            />
            <ProgressPanel steps={progresOperator(p.status, p.jumlah_berkas_wajib)} />
          </>
        }
      />
    </>
  );
}

export function PerbaikanBerkas({ id }: { id: string }) {
  const q = useQuery(pensiunDetailQuery(id));
  const p = q.data;
  return (
    <TrPage crumb={p ? `Pensiun / ${p.nomor} / Unggah ulang berkas` : 'Pensiun'}>
      {q.isError ? (
        <Panel>
          <ErrorState message={pesanGalat(q.error)} onRetry={() => q.refetch()} />
        </Panel>
      ) : !p ? (
        <Skeleton className='h-[420px] w-full rounded-[14px]' />
      ) : (
        <FormPerbaikan key={p.updated_at} p={p} />
      )}
    </TrPage>
  );
}
