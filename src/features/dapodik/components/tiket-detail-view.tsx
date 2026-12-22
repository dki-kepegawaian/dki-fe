'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  InfoGrid,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  Skeleton,
  SummaryPanel,
  TrButton,
  TrTextarea
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { tgl, tglJam } from '@/lib/format';
import { statusDef } from '@/lib/status';
import { cn } from '@/lib/utils';
import { DialogAlasan } from '@/features/cuti/components/shared';
import { dapodikKeys, ringkasanQuery, tiketQuery } from '../api/queries';
import { batalkanTiket, lengkapiTiket, tinjauTiket } from '../api/service';
import type { Tiket } from '../api/types';
import {
  isianItems,
  jenisLabel,
  LampiranList,
  LampiranSlot,
  progresTiket,
  tiketFinal,
  uraianLabel
} from './shared';

export function TiketDetailView({ id }: { id: string }) {
  const { data: me } = useMe();
  const q = useQuery(tiketQuery(id));

  if (q.isLoading || !me)
    return (
      <div className='flex flex-col gap-4'>
        <Skeleton className='h-7 w-[320px]' />
        <Skeleton className='h-3 w-[220px]' />
        <Panel className='h-[240px]' />
      </div>
    );
  if (q.isError)
    return q.error instanceof ApiError && q.error.status === 404 ? (
      <EmptyState
        title='Tiket tidak ditemukan'
        description='Tiket ini tidak ada atau di luar wilayah kerja Anda.'
      />
    ) : (
      <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
    );
  const t = q.data!;
  return (
    <>
      <Crumb
        trail={
          me.role === 'operator_sekolah'
            ? 'Layanan Dapodik / Tiket saya'
            : `Layanan Dapodik / ${t.nomor}`
        }
      />
      {me.role === 'operator_sekolah' ? (
        <StatusTiket t={t} />
      ) : (
        <ProsesTiket t={t} bisaTinjau={me.role === 'staf_sudin'} />
      )}
    </>
  );
}

/* ---------------------------------------------------------------- DP4 · Staf Sudin */

function IsiPermintaan({ t }: { t: Tiket }) {
  return (
    <Panel className='flex flex-col gap-5'>
      <PanelTitle>Isi permintaan</PanelTitle>
      <InfoGrid
        items={[...isianItems(t), { label: uraianLabel(t.jenis), value: t.uraian }]}
        className='sm:[&>div:last-child]:col-span-2'
      />
      {t.balasan_info && (
        <InfoGrid
          columns={1}
          items={[{ label: 'Balasan sekolah atas permintaan info', value: t.balasan_info }]}
        />
      )}
      <div className='border-line border-t' />
      <div className='flex flex-col gap-3'>
        <h3 className='text-ink text-sm leading-[1.4] font-semibold'>Lampiran</h3>
        <LampiranList tiket={t} />
      </div>
    </Panel>
  );
}

function TiketBatal({ t }: { t: Tiket }) {
  if (t.status !== 'dibatalkan') return null;
  const h = t.riwayat?.find((r) => r.ke_status === 'dibatalkan');
  return (
    <Callout tone='neutral' title='Tiket dibatalkan sekolah'>
      {h && `${h.catatan} · ${h.oleh_nama}, ${tglJam(h.created_at)}`}
    </Callout>
  );
}

function ProsesTiket({ t, bisaTinjau }: { t: Tiket; bisaTinjau: boolean }) {
  return (
    <>
      <PageTitle
        back={{ href: '/dashboard/dapodik', label: 'Kembali ke antrean tiket' }}
        title={`${bisaTinjau && t.status === 'baru' ? 'Tinjau tiket' : 'Tiket'} ${t.nomor}`}
        badge={<StatusBadge modul='dapodik' status={t.status} />}
        description={`${jenisLabel(t.jenis)} · ${t.sekolah?.nama ?? ''}`}
      />
      <DetailLayout
        main={
          <>
            <IsiPermintaan t={t} />
            {t.status === 'baru' && bisaTinjau && <Keputusan t={t} />}
            {t.status === 'perlu_info_tambahan' && (
              <Callout tone='warning' title='Menunggu info tambahan dari sekolah'>
                {t.permintaan_info}
              </Callout>
            )}
            <TiketBatal t={t} />
            {t.status === 'selesai' && (
              <Panel className='flex flex-col gap-3'>
                <PanelTitle>Catatan penyelesaian</PanelTitle>
                <p className='text-ink text-sm leading-[1.5] whitespace-pre-line'>
                  {t.catatan_penyelesaian}
                </p>
                <p className='text-ink-2 text-xs'>
                  {t.penyelesai_nama} · {tglJam(t.diselesaikan_at)}
                </p>
              </Panel>
            )}
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Sekolah', value: t.sekolah?.nama },
                { label: 'NPSN', value: t.sekolah?.npsn },
                { label: 'Pengaju', value: t.pengaju_nama ? `${t.pengaju_nama} · Operator` : '' },
                { label: 'Tenggat tinjau', value: tgl(t.tenggat) }
              ]}
            />
            <ProgressPanel steps={progresTiket(t, 'staf')} />
          </>
        }
      />
    </>
  );
}

function Keputusan({ t }: { t: Tiket }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [keputusan, setKeputusan] = React.useState<'selesai' | 'perlu_info_tambahan'>('selesai');
  const [catatan, setCatatan] = React.useState('');
  const [error, setError] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);

  const m = useMutation({
    mutationFn: () => tinjauTiket(t.id, { keputusan, catatan: catatan.trim() }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: dapodikKeys.all });
      setConfirm(false);
      toast.success(r.status === 'selesai' ? 'Tiket selesai' : 'Permintaan info terkirim', {
        description: `${r.nomor} · ${r.sekolah?.nama ?? ''}`
      });
      if (r.status === 'selesai') router.push('/dashboard/dapodik');
    },
    onError: (e) => {
      setConfirm(false);
      toast.error('Tinjauan gagal disimpan', {
        description: e instanceof ApiError ? e.message : undefined
      });
    }
  });

  const submit = () => {
    if (!catatan.trim()) {
      setError(
        keputusan === 'selesai'
          ? 'Catatan penyelesaian wajib diisi.'
          : 'Tulis info yang perlu dilengkapi sekolah.'
      );
      return;
    }
    setError('');
    if (keputusan === 'selesai') setConfirm(true);
    else m.mutate();
  };

  const opsi = [
    { value: 'selesai' as const, label: 'Informasi lengkap' },
    { value: 'perlu_info_tambahan' as const, label: 'Perlu info tambahan' }
  ];
  const revisi = t.jenis === 'revisi_akun_operator';

  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle>Keputusan</PanelTitle>
      <div className='flex flex-col gap-2'>
        <p className='text-ink text-sm leading-[1.4] font-medium'>Kelengkapan informasi</p>
        <div className='flex flex-wrap gap-2' role='radiogroup' aria-label='Kelengkapan informasi'>
          {opsi.map((o) => {
            const active = keputusan === o.value;
            return (
              <button
                key={o.value}
                type='button'
                role='radio'
                aria-checked={active}
                onClick={() => {
                  setKeputusan(o.value);
                  setError('');
                }}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2 text-[13px] leading-[1.4] transition-colors',
                  active
                    ? 'bg-selected text-ink border-transparent font-medium'
                    : 'bg-surface border-line text-ink-2 hover:bg-sunken'
                )}
              >
                <span
                  className={cn(
                    'flex size-3.5 items-center justify-center rounded-full border',
                    active ? 'border-ink border-[1.5px]' : 'border-control'
                  )}
                >
                  {active && <span className='bg-ink size-1.5 rounded-full' />}
                </span>
                {o.label}
              </button>
            );
          })}
        </div>
      </div>

      {keputusan === 'selesai' ? (
        <>
          <Callout
            tone='info'
            icon={<Lu.Send className='size-[18px]' />}
            title={
              revisi
                ? 'Proses pergantian di aplikasi Dapodik'
                : 'Proses permintaan di aplikasi Dapodik'
            }
          >
            Langkah ini di luar Teralur. Setelah selesai, tulis hasilnya di catatan penyelesaian.
          </Callout>
          <Field label='Catatan penyelesaian' required error={error}>
            <TrTextarea
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              invalid={!!error}
              maxLength={2000}
            />
          </Field>
        </>
      ) : (
        <Field
          label='Info yang perlu dilengkapi sekolah'
          required
          error={error}
          hint='Operator sekolah melihat kalimat ini di tiketnya.'
        >
          <TrTextarea
            rows={3}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            invalid={!!error}
            maxLength={2000}
            placeholder='Mis. Unggah ijazah atau akta kelahiran, lalu tulis tanggal lahir yang benar.'
          />
        </Field>
      )}

      <div className='flex flex-wrap justify-end gap-3'>
        <TrButton variant='secondary' onClick={() => router.push('/dashboard/dapodik')}>
          Batal
        </TrButton>
        {keputusan === 'selesai' ? (
          <TrButton icon={<Lu.Check className='size-4' />} onClick={submit}>
            Tandai selesai & kirim catatan
          </TrButton>
        ) : (
          <TrButton
            icon={<Lu.Send className='size-4' />}
            loading={m.isPending}
            loadingText='Mengirim…'
            onClick={submit}
          >
            Minta info tambahan
          </TrButton>
        )}
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Tandai tiket selesai?'
        items={[
          { label: 'Tiket', value: `${t.nomor} · ${jenisLabel(t.jenis)}` },
          { label: 'Sekolah', value: t.sekolah?.nama }
        ]}
        consequence='Catatan penyelesaian dikirim ke operator sekolah. Tiket yang sudah selesai tidak dapat dibuka lagi.'
        confirmLabel='Ya, tandai selesai'
        loadingText='Mengirim…'
        loading={m.isPending}
        onConfirm={() => m.mutate()}
      />
    </Panel>
  );
}

/* ---------------------------------------------------------------- DP5 · Operator */

function StatusTiket({ t }: { t: Tiket }) {
  const router = useRouter();
  const ringkasan = useQuery(ringkasanQuery());
  const perlu = ringkasan.data?.perlu_info_tambahan ?? 0;
  const lengkapi = t.status === 'perlu_info_tambahan';

  return (
    <>
      <PageTitle
        back={{ href: '/dashboard/dapodik', label: 'Kembali ke Layanan Dapodik' }}
        title={lengkapi ? 'Lengkapi tiket Dapodik' : 'Status tiket Dapodik'}
        description={`${t.sekolah?.nama ?? ''} · ${perlu} tiket perlu info tambahan`}
        action={
          <>
            {!tiketFinal(t) && <BatalkanTiket t={t} />}
            <TrButton
              variant='secondary'
              icon={<Lu.Plus className='size-4' />}
              onClick={() => router.push('/dashboard/dapodik')}
            >
              Buat tiket baru
            </TrButton>
          </>
        }
      />
      <DetailLayout
        main={<TiketCard t={t} />}
        aside={<ProgressPanel steps={progresTiket(t, 'operator')} />}
      />
    </>
  );
}

function BatalkanTiket({ t }: { t: Tiket }) {
  const qc = useQueryClient();
  const [buka, setBuka] = React.useState(false);
  const m = useMutation({
    mutationFn: (alasan: string) => batalkanTiket(t.id, alasan),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: dapodikKeys.all });
      setBuka(false);
      toast.success('Tiket dibatalkan', { description: `${r.nomor} · ${jenisLabel(r.jenis)}` });
    },
    onError: (e) =>
      toast.error('Tiket gagal dibatalkan', {
        description: e instanceof ApiError ? e.message : undefined
      })
  });
  return (
    <>
      <TrButton
        variant='secondary'
        icon={<Lu.X className='size-4' />}
        onClick={() => setBuka(true)}
      >
        Batalkan tiket
      </TrButton>
      <DialogAlasan
        open={buka}
        onOpenChange={setBuka}
        title='Batalkan tiket ini?'
        items={[{ label: 'Tiket', value: `${t.nomor} · ${jenisLabel(t.jenis)}` }]}
        label='Alasan pembatalan'
        placeholder='Mis. salah memilih jenis layanan'
        consequence='Tiket tidak bisa dilanjutkan lagi. Kirim tiket baru bila layanan masih diperlukan.'
        confirmLabel='Ya, batalkan tiket'
        loadingText='Membatalkan…'
        danger
        loading={m.isPending}
        onKirim={(alasan) => m.mutate(alasan)}
      />
    </>
  );
}

function TiketCard({ t }: { t: Tiket }) {
  const [riwayat, setRiwayat] = React.useState(false);
  const items = isianItems(t);
  const sub =
    t.status === 'selesai' && t.diselesaikan_at
      ? `${t.nomor} · selesai ${tgl(t.diselesaikan_at)}`
      : `${t.nomor} · dikirim ${tgl(t.created_at)}`;

  return (
    <Panel className='flex flex-col gap-4'>
      <div className='flex items-start gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <h2 className='text-ink text-base font-semibold'>{jenisLabel(t.jenis)}</h2>
          <p className='text-ink-2 text-[13px]'>{sub}</p>
        </div>
        <StatusBadge modul='dapodik' status={t.status} />
      </div>

      <InfoGrid
        columns={items.length === 3 ? 3 : 2}
        items={items.length ? items : [{ label: uraianLabel(t.jenis), value: t.uraian }]}
      />

      {t.status === 'perlu_info_tambahan' && <LengkapiForm t={t} />}

      {t.status === 'baru' && (
        <Callout tone='info' title='Menunggu tinjauan admin Dapodik'>
          Admin Dapodik Sudin meninjau tiket ini paling lambat {tgl(t.tenggat)}.
        </Callout>
      )}

      <TiketBatal t={t} />

      {t.status === 'selesai' && (
        <div className='bg-sunken flex flex-col gap-2 rounded-[12px] p-4'>
          <p className='text-ink flex items-center gap-2 text-sm font-semibold'>
            <Lu.CircleCheck className='text-st-selesai-fg size-[18px]' />
            Catatan penyelesaian admin
          </p>
          <p className='text-ink text-[13px] leading-[1.5] whitespace-pre-line'>
            {t.catatan_penyelesaian}
          </p>
          <p className='text-ink-2 text-xs'>{t.penyelesai_nama} · Admin Dapodik Sudin</p>
        </div>
      )}

      {riwayat && (
        <div className='flex flex-col gap-4'>
          {items.length > 0 && (
            <InfoGrid columns={1} items={[{ label: uraianLabel(t.jenis), value: t.uraian }]} />
          )}
          <LampiranList tiket={t} />
          <ol className='border-line flex flex-col gap-3 border-t pt-4'>
            {(t.riwayat ?? []).map((h, i) => (
              <li key={i} className='flex flex-col gap-0.5 leading-[1.4]'>
                <p className='text-ink text-[13px] font-medium'>
                  {statusDef('dapodik', h.ke_status).label} · {h.oleh_nama}
                </p>
                {h.catatan && <p className='text-ink-2 text-[13px]'>{h.catatan}</p>}
                <p className='text-ink-3 text-xs'>{tglJam(h.created_at)}</p>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className='flex justify-end'>
        <TrButton variant='ghost' onClick={() => setRiwayat((v) => !v)}>
          {riwayat ? 'Sembunyikan riwayat' : 'Lihat riwayat'}
          <Lu.ChevronRight className={cn('size-4 transition-transform', riwayat && 'rotate-90')} />
        </TrButton>
      </div>
    </Panel>
  );
}

function LengkapiForm({ t }: { t: Tiket }) {
  const qc = useQueryClient();
  const [balasan, setBalasan] = React.useState('');
  const [file, setFile] = React.useState<File | null>(null);
  const [errors, setErrors] = React.useState<{ balasan?: string; file?: string }>({});

  const m = useMutation({
    mutationFn: () => lengkapiTiket(t.id, balasan.trim(), file ? [file] : []),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: dapodikKeys.all });
      toast.success('Kelengkapan terkirim', { description: `${r.nomor} · ${jenisLabel(r.jenis)}` });
    },
    onError: (e) =>
      toast.error('Kelengkapan gagal dikirim', {
        description: e instanceof ApiError ? e.message : undefined
      })
  });

  const pick = (f: File | null) => {
    setFile(f);
    setErrors((s) => ({
      ...s,
      file:
        f && f.size > 2 * 1024 * 1024
          ? 'Ukuran berkas lebih dari 2 MB.'
          : f && !/\.pdf$/i.test(f.name)
            ? 'Berkas harus PDF.'
            : undefined
    }));
  };

  const submit = () => {
    const e = {
      ...errors,
      balasan: balasan.trim() ? undefined : 'Balasan untuk admin wajib diisi.'
    };
    setErrors(e);
    if (e.balasan || e.file) return;
    m.mutate();
  };

  return (
    <>
      <Callout tone='warning' title='Admin meminta info tambahan'>
        {t.permintaan_info}
      </Callout>
      <Field label='Balasan untuk admin' required error={errors.balasan}>
        <TrTextarea
          rows={3}
          value={balasan}
          onChange={(e) => setBalasan(e.target.value)}
          invalid={!!errors.balasan}
          maxLength={2000}
        />
      </Field>
      <LampiranSlot
        label='Dokumen pendukung'
        hint='PDF, maks. 2 MB'
        file={file}
        onChange={pick}
        error={errors.file}
      />
      <div className='flex justify-end'>
        <TrButton
          icon={<Lu.Send className='size-4' />}
          loading={m.isPending}
          loadingText='Mengirim…'
          onClick={submit}
        >
          Kirim kelengkapan
        </TrButton>
      </div>
    </>
  );
}
