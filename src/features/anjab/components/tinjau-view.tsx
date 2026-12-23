'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { TrPage } from '@/components/teralur/page';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  InfoGrid,
  PageTitle,
  Panel,
  PanelTitle,
  PersonCell,
  type ProgressStep,
  ProgressPanel,
  SkeletonRows,
  TrButton,
  TrTable,
  TrTextarea
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { nip, tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import { anjabKeys, sekolahQuery } from '../api/queries';
import { tinjauSekolah } from '../api/service';
import type { AnjabSekolah, Guru, VersiHasil } from '../api/types';
import { PerbaruiView } from './perbarui-view';
import { SelisihBadge, isStaf } from './shared';

/** /dashboard/anjab/sekolah/[id]: operator → A4, peran lain → A5. */
export function SekolahView({ id }: { id: string }) {
  const { data: me, isLoading } = useMe();
  if (isLoading)
    return (
      <TrPage crumb='Analisis Jabatan'>
        <Panel>
          <SkeletonRows />
        </Panel>
      </TrPage>
    );
  if (me?.role === 'operator_sekolah') return <PerbaruiView id={id} />;
  return <TinjauView id={id} />;
}

function TinjauView({ id }: { id: string }) {
  const detail = useQuery(sekolahQuery(id));
  const d = detail.data;
  const crumb = d
    ? `Analisis Jabatan / Periode ${d.tahun_ajaran} / ${d.sekolah.nama}`
    : 'Analisis Jabatan';
  return (
    <TrPage crumb={crumb}>
      {detail.isLoading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : detail.error || !d ? (
        <Panel>
          <ErrorState
            message={detail.error instanceof ApiError ? detail.error.message : undefined}
            onRetry={() => void detail.refetch()}
          />
        </Panel>
      ) : (
        <Tinjau data={d} />
      )}
    </TrPage>
  );
}

const GURU_COLUMNS: Column<Guru>[] = [
  {
    key: 'guru',
    header: 'Guru',
    width: 'flex',
    cell: (g) => (
      <PersonCell
        large
        name={g.nama}
        sub={[
          g.nip ? nip(g.nip) : 'Tanpa NIP',
          g.golongan,
          !g.dihitung && 'pensiun, tidak dihitung'
        ]
          .filter(Boolean)
          .join(' · ')}
      />
    )
  },
  { key: 'sertifikasi', header: 'Sertifikasi', width: 200, cell: (g) => g.sertifikasi || '—' },
  { key: 'sk', header: 'Mapel menurut SK', width: 170, cell: (g) => g.mapel_sk || '—' },
  {
    key: 'riil',
    header: 'Mapel riil',
    width: 170,
    cell: (g) => (
      <div className='flex flex-col items-start gap-1.5'>
        <span>{g.mapel_riil || '—'}</span>
        {g.dihitung && g.mapel_riil !== g.mapel_sk && <Badge tone='tindakan'>Beda dengan SK</Badge>}
      </div>
    )
  },
  { key: 'jp', header: 'JP riil', width: 80, align: 'right', cell: (g) => g.jp_riil || '—' }
];

/** "3 guru · IPA, B. Indonesia" dari baris selisih. */
function ringkas(v: VersiHasil | undefined, arah: 'kurang' | 'lebih') {
  if (!v) return '—';
  const rows = v.mapel.filter((m) => (arah === 'kurang' ? m.selisih < 0 : m.selisih > 0));
  const n = arah === 'kurang' ? v.kurang : v.lebih;
  if (!n) return '0 guru';
  return `${n} guru · ${rows.map((m) => m.mapel.replace(/^Bahasa /, 'B. ')).join(', ')}`;
}

function Tinjau({ data }: { data: AnjabSekolah }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const staf = isStaf(me?.role);
  const hasil = data.hasil;
  const [catatan, setCatatan] = React.useState('');
  const [error, setError] = React.useState<string>();
  const [confirm, setConfirm] = React.useState<'ditetapkan' | 'dikembalikan' | null>(null);

  const tinjau = useMutation({
    mutationFn: (keputusan: 'ditetapkan' | 'dikembalikan') =>
      tinjauSekolah(data.id, {
        keputusan,
        catatan: catatan.trim() || undefined
      }),
    onSuccess: (d, keputusan) => {
      qc.setQueryData(anjabKeys.detail(d.id), d);
      void qc.invalidateQueries({ queryKey: anjabKeys.all });
      setConfirm(null);
      setCatatan('');
      toast.success(
        keputusan === 'ditetapkan' ? 'Hasil Anjab ditetapkan' : 'Dikembalikan ke sekolah',
        {
          description: `Kiriman ke-${d.kiriman_ke} · ${d.sekolah.nama}`
        }
      );
    },
    onError: (e) => toast.error('Gagal menyimpan hasil tinjauan', { description: e.message })
  });

  const kembalikan = () => {
    if (!catatan.trim()) {
      setError('Wajib diisi jika dikembalikan. Jelaskan data yang perlu diperbaiki.');
      return;
    }
    setConfirm('dikembalikan');
  };

  const perbedaan = hasil?.perbedaan ?? [];
  const guruDihitung = hasil ? `${hasil.guru_dihitung} dari ${hasil.guru_total}` : '—';
  const kurang = ringkas(hasil?.versi_riil, 'kurang');
  const lebih = ringkas(hasil?.versi_riil, 'lebih');
  const bisaTinjau = staf && data.status === 'dikirim';
  const kiriman = data.kiriman_ke
    ? `kiriman ke-${data.kiriman_ke}${data.dikirim_at ? `, ${tgl(data.dikirim_at)}` : ''}`
    : 'belum dikirim';

  const keputusanPanel = (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle>Keputusan peninjauan</PanelTitle>
      <InfoGrid
        columns={3}
        items={[
          { label: 'Guru dihitung', value: guruDihitung },
          {
            label: 'Kekurangan (riil)',
            value: (
              <span className={cn(hasil?.versi_riil.kurang && 'text-st-tindakan-fg')}>
                {kurang}
              </span>
            )
          },
          { label: 'Kelebihan (riil)', value: lebih }
        ]}
      />
      {bisaTinjau ? (
        <>
          <Field label='Catatan untuk sekolah' error={error}>
            <TrTextarea
              rows={3}
              maxLength={2000}
              value={catatan}
              invalid={!!error}
              placeholder='Wajib diisi jika dikembalikan. Jelaskan data yang perlu diperbaiki.'
              onChange={(e) => {
                setCatatan(e.target.value);
                setError(undefined);
              }}
            />
          </Field>
          <div className='flex flex-wrap justify-end gap-3'>
            <TrButton
              className='bg-st-ditolak-bg text-st-ditolak-fg hover:bg-st-ditolak-bg hover:opacity-90'
              variant='ghost'
              icon={<Lu.ArrowLeft className='size-4' />}
              onClick={kembalikan}
            >
              Kembalikan ke sekolah
            </TrButton>
            <TrButton
              icon={<Lu.Check className='size-4' />}
              onClick={() => setConfirm('ditetapkan')}
            >
              Tetapkan hasil
            </TrButton>
          </div>
        </>
      ) : data.status === 'ditetapkan' ? (
        <Callout
          tone='success'
          title={`Ditetapkan ${data.ditinjau_at ? tgl(data.ditinjau_at) : ''}`}
        >
          {data.catatan_sudin || 'Hasil dipakai sebagai dasar kebutuhan guru.'}
        </Callout>
      ) : data.status === 'dikembalikan' ? (
        <Callout tone='warning' title='Dikembalikan ke sekolah'>
          {data.catatan_sudin}
        </Callout>
      ) : data.status === 'draf' ? (
        <Callout tone='neutral' icon={<Lu.Clock3 className='size-[18px]' />}>
          Sekolah belum mengirim pembaruan. Angka di atas dihitung dari data saat ini.
        </Callout>
      ) : (
        <Callout tone='info'>Menunggu peninjauan Staf Sudin.</Callout>
      )}
    </Panel>
  );

  return (
    <>
      <PageTitle
        back={{
          href: `/dashboard/anjab?periode=${data.periode_id}`,
          label: 'Kembali ke Analisis Jabatan'
        }}
        title='Tinjau hasil Anjab sekolah'
        badge={<StatusBadge modul='anjab' status={data.status} />}
        description={`${data.sekolah.nama} · ${kiriman}`}
      />
      <Panel className='flex flex-col gap-4'>
        <PanelTitle>Kebutuhan guru per mapel</PanelTitle>
        {!hasil || (hasil.versi_sk.mapel.length === 0 && hasil.versi_riil.mapel.length === 0) ? (
          <EmptyState
            icon={<Lu.ChartColumn className='size-5' />}
            title='Belum ada data untuk dihitung'
            description='Kebutuhan guru muncul setelah sekolah mengisi rombel dan data guru.'
          />
        ) : (
          <>
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
              <VersiTable title='Versi SK' versi={hasil.versi_sk} />
              <VersiTable title='Versi kondisi riil' versi={hasil.versi_riil} />
            </div>
            {perbedaan.length > 0 ? (
              <Callout tone='info' title={`Perbedaan versi berasal dari ${perbedaan.length} guru`}>
                {perbedaan.map((p) => (
                  <p key={p.nama}>
                    {p.nama} ber-SK {p.mapel_sk} tetapi mengajar {p.mapel_riil}.
                  </p>
                ))}
              </Callout>
            ) : (
              <Callout tone='neutral'>Mapel riil semua guru sama dengan SK.</Callout>
            )}
          </>
        )}
      </Panel>
      <div className='flex w-full flex-col gap-3'>
        <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Data guru</h2>
        <TrTable
          columns={GURU_COLUMNS}
          rows={data.guru ?? []}
          rowKey={(g) => g.id}
          empty={
            <EmptyState
              icon={<Lu.Users className='size-5' />}
              title='Belum ada data guru'
              description='Guru muncul setelah sekolah mengisi data Anjab.'
            />
          }
        />
      </div>
      <DetailLayout main={keputusanPanel} aside={<ProgressPanel steps={stafSteps(data, staf)} />} />

      <ConfirmDialog
        open={confirm === 'ditetapkan'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Tetapkan hasil Anjab ${data.sekolah.nama}?`}
        items={[
          {
            label: 'Kiriman',
            value: `Kiriman ke-${data.kiriman_ke}${data.dikirim_at ? ` · ${tgl(data.dikirim_at)}` : ''}`
          },
          { label: 'Guru dihitung', value: guruDihitung },
          { label: 'Kekurangan (riil)', value: kurang },
          { label: 'Kelebihan (riil)', value: lebih }
        ]}
        consequence='Status menjadi Ditetapkan dan hasil dipakai sebagai dasar kebutuhan guru. Sekolah tidak dapat mengubahnya lagi.'
        confirmLabel='Ya, tetapkan hasil'
        loadingText='Menetapkan…'
        loading={tinjau.isPending}
        onConfirm={() => tinjau.mutate('ditetapkan')}
      />
      <ConfirmDialog
        open={confirm === 'dikembalikan'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Kembalikan ke ${data.sekolah.nama}?`}
        items={[
          { label: 'Kiriman', value: `Kiriman ke-${data.kiriman_ke}` },
          { label: 'Catatan untuk sekolah', value: catatan.trim() }
        ]}
        consequence='Operator sekolah menerima catatan ini, memperbaiki data, lalu mengirim ulang.'
        confirmLabel='Ya, kembalikan'
        loadingText='Mengembalikan…'
        danger
        loading={tinjau.isPending}
        onConfirm={() => tinjau.mutate('dikembalikan')}
      />
    </>
  );
}

function VersiTable({ title, versi }: { title: string; versi: VersiHasil }) {
  const totalK = versi.mapel.reduce((a, m) => a + m.kebutuhan, 0);
  const totalT = versi.mapel.reduce((a, m) => a + m.tersedia, 0);
  return (
    <div className='flex min-w-0 flex-col gap-3'>
      <p className='text-ink text-sm font-semibold'>{title}</p>
      <div className='border-line rounded-[14px] border px-4 pt-3 pb-1'>
        <div className='w-full overflow-x-auto'>
          <table className='w-full min-w-[420px] border-separate border-spacing-0 text-[13px]'>
            <thead>
              <tr className='text-ink-2 text-xs'>
                <th className='bg-sunken rounded-l-[10px] px-3 py-2.5 text-left font-medium'>
                  Mapel
                </th>
                <th className='bg-sunken px-3 py-2.5 text-left font-medium'>Kebutuhan</th>
                <th className='bg-sunken px-3 py-2.5 text-left font-medium'>Tersedia</th>
                <th className='bg-sunken rounded-r-[10px] px-3 py-2.5 text-right font-medium'>
                  Selisih
                </th>
              </tr>
            </thead>
            <tbody className='text-ink'>
              {versi.mapel.map((m) => (
                <tr key={m.mapel} className='[&>td]:border-line [&:not(:first-child)>td]:border-t'>
                  <td className='px-3 py-3'>{m.mapel}</td>
                  <td className='px-3 py-3'>{m.kebutuhan}</td>
                  <td className='px-3 py-3'>{m.tersedia}</td>
                  <td className='px-3 py-2.5 text-right'>
                    <SelisihBadge selisih={m.selisih} />
                  </td>
                </tr>
              ))}
              <tr className='[&>td]:border-line font-semibold [&>td]:border-t'>
                <td className='px-3 py-3'>Total</td>
                <td className='px-3 py-3'>{totalK}</td>
                <td className='px-3 py-3'>{totalT}</td>
                <td className='px-3 py-3 text-right whitespace-nowrap'>
                  Kurang {versi.kurang} · Lebih {versi.lebih}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function stafSteps(d: AnjabSekolah, staf: boolean): ProgressStep[] {
  const kembali = (d.riwayat ?? []).filter((r) => r.ke_status === 'dikembalikan').length;
  const steps: ProgressStep[] = [];
  if (d.status === 'draf') {
    return [
      { label: 'Dikirim sekolah', note: 'Menunggu sekolah', state: 'current' },
      { label: 'Tinjau hasil', state: 'todo' },
      { label: 'Ditetapkan', state: 'todo' }
    ];
  }
  steps.push({ label: 'Dikirim sekolah', state: 'done' });
  if (kembali) {
    steps.push({ label: 'Dikembalikan dengan catatan', state: 'done' });
    if (d.status === 'dikembalikan') {
      steps.push({
        label: 'Dikirim ulang',
        note: 'Menunggu sekolah',
        state: 'current'
      });
      steps.push({ label: 'Tinjau hasil', state: 'todo' });
      steps.push({ label: 'Ditetapkan', state: 'todo' });
      return steps;
    }
    steps.push({ label: 'Dikirim ulang', state: 'done' });
  }
  if (d.status === 'ditetapkan') {
    steps.push({ label: 'Tinjau hasil', state: 'done' });
    steps.push({
      label: 'Ditetapkan',
      note: d.ditinjau_at ? tgl(d.ditinjau_at) : undefined,
      state: 'done'
    });
  } else {
    steps.push({
      label: 'Tinjau hasil',
      note: staf ? 'Anda' : 'Staf Sudin',
      state: 'current'
    });
    steps.push({ label: 'Ditetapkan', state: 'todo' });
  }
  return steps;
}
