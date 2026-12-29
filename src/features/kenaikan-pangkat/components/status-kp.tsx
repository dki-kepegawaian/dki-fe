'use client';

// K6 Status Kenaikan Pangkat (operator sekolah) + perbaikan berkas (POST /:id/perbaikan).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import {
  DetailLayout,
  EmptyState,
  ErrorState,
  PageTitle,
  Panel,
  ProgressPanel,
  Skeleton,
  TrButton
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { nip } from '@/lib/format';
import { kpDetailQuery, kpKeys, kpListQuery } from '../api/queries';
import { batalkanKP, perbaikiKP } from '../api/service';
import type { KenaikanPangkat } from '../api/types';
import { AlasanDialog } from './alasan-dialog';
import { BerkasUnggahRow, useSlotBerkas } from './berkas-unggah';
import { cekIsian, type Isian, IsianSyaratFields } from './isian-syarat';
import {
  gabung,
  golPanah,
  KETERANGAN_BERKAS,
  KP_BASE,
  KPBadge,
  labelPeriode,
  langkahKP,
  tglP
} from './shared';
import { AkhirTanpaSk, SkTerbit } from './verifikasi-kp';

function TidakValidBox({ data }: { data: KenaikanPangkat }) {
  const tv = (data.berkas ?? []).filter((b) => b.valid === false);
  return (
    <div className='bg-st-tindakan-bg flex flex-col gap-2.5 rounded-[12px] px-4 py-3.5'>
      <p className='text-st-tindakan-fg text-[13px] leading-[1.4] font-semibold'>
        {data.berkas_tidak_valid} berkas dinyatakan Tidak Valid oleh Sudin
      </p>
      {tv.map((b) => (
        <div key={b.jenis} className='flex items-start gap-2.5'>
          <Lu.X className='text-st-tindakan-fg mt-0.5 size-4 shrink-0' />
          <div className='flex flex-col gap-0.5 leading-[1.4]'>
            <p className='text-ink text-sm font-medium'>{b.label}</p>
            {b.catatan && <p className='text-ink-2 text-xs'>{b.catatan}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

function PerbaikanForm({ data }: { data: KenaikanPangkat }) {
  const qc = useQueryClient();
  const tv = (data.berkas ?? []).filter((b) => b.valid === false);
  const { slots, unggah } = useSlotBerkas();
  const siap = tv.filter((b) => slots[b.jenis]?.dokumen && !slots[b.jenis]?.gagal).length;
  const [tried, setTried] = React.useState(false);
  const syarat = data.isian ?? [];
  const [isian, setIsian] = React.useState<Isian>(() =>
    Object.fromEntries(syarat.map((s) => [s.kode, s.nilai]))
  );
  const galat = cekIsian(syarat, isian);

  const kirim = useMutation({
    mutationFn: () =>
      perbaikiKP(data.id, {
        berkas: Object.fromEntries(tv.map((b) => [b.jenis, slots[b.jenis]?.dokumen?.id ?? ''])),
        isian: syarat.length ? isian : undefined
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: kpKeys.all });
      toast.success('Perbaikan berkas terkirim', {
        description: `${res.nomor} · ${res.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error('Gagal mengirim perbaikan', { description: e.message })
  });

  return (
    <div className='flex flex-col gap-3'>
      <p className='text-ink text-sm font-semibold'>Unggah ulang berkas yang tidak valid</p>
      {tv.map((b) => (
        <BerkasUnggahRow
          key={b.jenis}
          label={b.label}
          catatan={b.catatan}
          keterangan={KETERANGAN_BERKAS[b.jenis]}
          slot={slots[b.jenis]}
          onFile={(f) => unggah(b.jenis, f)}
        />
      ))}
      {syarat.length > 0 && (
        <IsianSyaratFields syarat={syarat} isian={isian} onChange={setIsian} errors={galat} />
      )}
      <div className='flex flex-wrap items-center gap-3 pt-1'>
        <p
          className={
            tried && siap < tv.length
              ? 'text-st-ditolak-fg flex-1 text-xs'
              : 'text-ink-2 flex-1 text-[13px]'
          }
        >
          {siap < tv.length
            ? `Unggah ${tv.length - siap} berkas lagi sebelum mengirim perbaikan.`
            : 'Semua berkas pengganti siap.'}
        </p>
        <TrButton
          icon={<Lu.Send className='size-4' />}
          loading={kirim.isPending}
          loadingText='Mengirim…'
          disabled={tv.some((b) => slots[b.jenis]?.uploading)}
          onClick={() => {
            setTried(true);
            if (siap === tv.length && tv.length > 0 && !Object.keys(galat).length) kirim.mutate();
          }}
        >
          Kirim perbaikan
        </TrButton>
      </div>
    </div>
  );
}

function ringkasStatus(d: KenaikanPangkat) {
  switch (d.status) {
    case 'diajukan':
      return 'Berkas sedang diverifikasi Sudin.';
    case 'terverifikasi':
      return 'Berkas terverifikasi Sudin, menunggu diusulkan ke BKD.';
    case 'diusulkan_ke_bkd':
      return 'Menunggu SK dari BKD Provinsi DKI Jakarta (di luar sistem).';
    case 'selesai':
      return `SK ${d.nomor_sk} · TMT ${tglP(d.tmt_pangkat)}. Pangkat sudah diperbarui.`;
    case 'ditolak_bkd':
      return 'Usulan ditolak BKD. Guru bisa diusulkan lagi.';
    case 'dibatalkan':
      return 'Pengajuan dibatalkan. Guru bisa diajukan lagi.';
    default:
      return '';
  }
}

function BatalkanPengajuan({ d }: { d: KenaikanPangkat }) {
  const qc = useQueryClient();
  const [buka, setBuka] = React.useState(false);
  const batal = useMutation({
    mutationFn: (alasan: string) => batalkanKP(d.id, alasan),
    onSuccess: () => {
      setBuka(false);
      qc.invalidateQueries({ queryKey: kpKeys.all });
      toast.success('Pengajuan kenaikan pangkat dibatalkan', {
        description: gabung(d.nomor, d.pendidik?.nama)
      });
    },
    onError: (e) => toast.error('Gagal membatalkan pengajuan', { description: e.message })
  });
  return (
    <div className='border-line flex justify-end border-t pt-4'>
      <TrButton variant='secondary' onClick={() => setBuka(true)}>
        Batalkan pengajuan
      </TrButton>
      <AlasanDialog
        open={buka}
        onOpenChange={setBuka}
        title='Batalkan pengajuan kenaikan pangkat?'
        items={[
          { label: 'Pegawai', value: gabung(d.pendidik?.nama, d.nomor) },
          { label: 'Usulan', value: golPanah(d.golongan_lama, d.golongan_baru) }
        ]}
        placeholder='mis. Salah pilih guru.'
        consequence='Sudin diberi tahu dan guru ini bisa diajukan lagi dengan berkas baru. Pengajuan yang dibatalkan tidak dapat dipulihkan.'
        confirmLabel='Ya, batalkan pengajuan'
        loadingText='Membatalkan…'
        loading={batal.isPending}
        onConfirm={(alasan) => batal.mutate(alasan)}
      />
    </div>
  );
}

/** Kartu utama (pengajuan yang sedang dibuka). */
function FokusCard({ id, crumb }: { id: string; crumb?: boolean }) {
  const q = useQuery(kpDetailQuery(id));
  if (q.isLoading) return <Skeleton className='h-[260px] w-full rounded-[14px]' />;
  if (q.isError)
    return (
      <Panel>
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      </Panel>
    );
  const d = q.data as KenaikanPangkat;
  return (
    <Panel className='flex flex-col gap-5'>
      {crumb && <Crumb trail={`Kenaikan Pangkat / ${d.nomor}`} />}
      <CardHead
        d={d}
        sub={gabung(d.nomor, d.pendidik?.nip ? `NIP ${nip(d.pendidik.nip)}` : '')}
        big
      />
      {d.status === 'selesai' && <SkTerbit data={d} bare />}
      {d.status === 'perlu_perbaikan' && (
        <>
          <TidakValidBox data={d} />
          <PerbaikanForm key={d.updated_at} data={d} />
        </>
      )}
      {d.status !== 'selesai' && d.status !== 'perlu_perbaikan' && (
        <p className='text-ink-2 text-sm leading-[1.5]'>{ringkasStatus(d)}</p>
      )}
      {(d.status === 'ditolak_bkd' || d.status === 'dibatalkan') && <AkhirTanpaSk data={d} />}
      {(d.status === 'diajukan' || d.status === 'perlu_perbaikan') && <BatalkanPengajuan d={d} />}
    </Panel>
  );
}

function CardHead({ d, sub, big }: { d: KenaikanPangkat; sub: string; big?: boolean }) {
  return (
    <div className='flex items-start gap-3'>
      <div className='flex min-w-0 flex-1 flex-col gap-1 leading-[1.4]'>
        <p className={big ? 'text-ink text-lg font-semibold' : 'text-ink text-base font-semibold'}>
          {d.pendidik?.nama ?? '—'}
        </p>
        <p className='text-ink-2 text-[13px]'>{sub}</p>
      </div>
      <KPBadge status={d.status} />
    </div>
  );
}

/** Kartu "Pengajuan lain". Perlu Perbaikan memuat detail untuk daftar berkas tidak valid. */
function LainCard({ d }: { d: KenaikanPangkat }) {
  const perlu = d.status === 'perlu_perbaikan';
  const det = useQuery({ ...kpDetailQuery(d.id), enabled: perlu });
  return (
    <Panel className='flex flex-col gap-4'>
      <CardHead d={d} sub={gabung(d.nomor, golPanah(d.golongan_lama, d.golongan_baru))} />
      {perlu ? (
        <>
          {det.data ? (
            <TidakValidBox data={det.data} />
          ) : (
            <Skeleton className='h-20 w-full rounded-[12px]' />
          )}
          <div className='flex justify-end'>
            <Link
              href={`${KP_BASE}/${d.id}`}
              className='bg-surface border-line text-ink hover:bg-sunken inline-flex items-center gap-2 rounded-[10px] border px-[18px] py-2.5 text-sm font-medium'
            >
              <Lu.Upload className='size-4' />
              Perbaiki berkas
            </Link>
          </div>
        </>
      ) : (
        <div className='flex flex-wrap items-center gap-3'>
          <p className='text-ink-2 flex-1 text-sm leading-[1.5]'>{ringkasStatus(d)}</p>
          <Link
            href={`${KP_BASE}/${d.id}`}
            className='text-action text-sm font-medium hover:underline'
          >
            Buka
          </Link>
        </div>
      )}
    </Panel>
  );
}

export function StatusKP({ focusId }: { focusId?: string }) {
  const me = useMe();
  const list = useQuery(kpListQuery({ per_page: 50 }));
  const rows = list.data?.data ?? [];
  const fokus = focusId ?? rows[0]?.id;
  const fokusRow = rows.find((r) => r.id === fokus);
  const detail = useQuery({ ...kpDetailQuery(fokus ?? ''), enabled: !!fokus });
  const lain = rows.filter((r) => r.id !== fokus);
  const periode = detail.data?.periode ?? fokusRow?.periode;

  return (
    <>
      <PageTitle
        back={{ href: KP_BASE, label: 'Kembali ke kenaikan pangkat' }}
        title='Status kenaikan pangkat'
        description={gabung(
          periode ? `Periode ${labelPeriode(periode)}` : '',
          me.data?.sekolah_nama
        )}
      />
      {list.isError ? (
        <Panel className='w-full'>
          <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
        </Panel>
      ) : list.isLoading ? (
        <Skeleton className='h-[260px] w-full rounded-[14px]' />
      ) : !fokus ? (
        <Panel className='w-full'>
          <EmptyState
            icon={<Lu.ChartNoAxesCombined className='size-5' />}
            title='Belum ada pengajuan kenaikan pangkat'
            description='Ajukan guru yang memenuhi syarat dari halaman kenaikan pangkat.'
            action={
              <Link
                href={`${KP_BASE}/ajukan`}
                className='text-action text-sm font-medium hover:underline'
              >
                Buat pengajuan
              </Link>
            }
          />
        </Panel>
      ) : (
        <DetailLayout
          main={
            <>
              <FokusCard id={fokus} crumb={!!focusId} />
              {lain.length > 0 && (
                <>
                  <h2 className='text-ink pt-2 text-base leading-[1.4] font-semibold'>
                    Pengajuan lain
                  </h2>
                  {lain.map((d) => (
                    <LainCard key={d.id} d={d} />
                  ))}
                </>
              )}
            </>
          }
          aside={
            <ProgressPanel
              steps={langkahKP(detail.data?.status ?? fokusRow?.status ?? 'diajukan', 'operator')}
            />
          }
        />
      )}
    </>
  );
}
