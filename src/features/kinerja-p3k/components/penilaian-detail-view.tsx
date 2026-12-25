'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import { PratinjauPdf } from '@/components/teralur/pratinjau-pdf';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  EmptyState,
  ErrorState,
  InfoGrid,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  Skeleton,
  type ProgressStep
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError, apiBlob } from '@/lib/api';
import { tglPanjang } from '@/lib/format';
import { penilaianQuery } from '../api/queries';
import type { Penilaian } from '../api/types';
import { AlasanBukaKembali, BukaKembaliButton } from './buka-kembali';
import {
  LihatButton,
  NilaiBesar,
  nilaiPredikat,
  PARAMETER,
  periodeKoma,
  UnduhButton
} from './shared';

export function PenilaianDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { data: me } = useMe();
  const q = useQuery(penilaianQuery(id));
  const p = q.data;
  const operator = me?.role === 'operator_sekolah';

  React.useEffect(() => {
    if (p?.status === 'draf' && operator) router.replace(`/dashboard/kinerja-p3k/${p.id}/nilai`);
  }, [p, operator, router]);

  if (q.isLoading || !me || (p?.status === 'draf' && operator))
    return (
      <div className='flex flex-col gap-4'>
        <Skeleton className='h-7 w-[320px]' />
        <Skeleton className='h-3 w-[220px]' />
        <Panel className='h-[360px]' />
      </div>
    );
  if (q.isError || !p)
    return q.error instanceof ApiError && q.error.status === 404 ? (
      <EmptyState
        title='Penilaian tidak ditemukan'
        description='Penilaian ini tidak ada atau di luar wilayah kerja Anda.'
      />
    ) : (
      <ErrorState message={q.error?.message} onRetry={() => q.refetch()} />
    );

  const back = operator
    ? { href: '/dashboard/kinerja-p3k', label: 'Kembali ke daftar pegawai' }
    : { href: '/dashboard/kinerja-p3k', label: 'Kembali ke antrean' };
  const nama = p.pendidik?.nama ?? '';
  const periode = periodeKoma({ tahun: p.tahun, semester: p.semester });

  return (
    <>
      <Crumb trail={`Kinerja P3K PW / Semester ${p.semester} ${p.tahun} / ${nama}`} />
      {p.status === 'menunggu_ttd' ? (
        <>
          <PageTitle
            back={back}
            title='Cetak dokumen penilaian'
            badge={<StatusBadge modul='kinerja_p3k' status={p.status} />}
            description={`${nama} · ${periode}`}
            action={me.role === 'staf_sudin' ? <BukaKembaliButton p={p} /> : undefined}
          />
          <DetailLayout
            main={
              <>
                <Callout
                  tone='neutral'
                  icon={<Lu.Clock3 className='size-5' />}
                  title='Antar dokumen cetak ke Sudin'
                  className='rounded-[14px]'
                >
                  Pejabat Penilai menandatangani basah di Sudin. Status menjadi Final setelah Staf
                  Sudin mengunggah hasil pindai.
                </Callout>
                {p.dokumen_sistem && <PratinjauDokumen p={p} />}
              </>
            }
            aside={
              <>
                <NilaiAkhirPanel p={p} />
                <ProgressPanel steps={progres(p, operator)} />
              </>
            }
          />
        </>
      ) : p.status === 'final' ? (
        <>
          <PageTitle
            back={back}
            title={`Dokumen kinerja ${nama}`}
            badge={<StatusBadge modul='kinerja_p3k' status={p.status} />}
            description={`${p.pendidik?.jabatan ?? ''} · ${periode}`}
          />
          <DetailLayout
            main={
              <>
                <FinalHero p={p} />
                <NilaiParameter p={p} />
              </>
            }
            aside={
              <>
                <NilaiAkhirPanel p={p} />
                <ProgressPanel steps={progres(p, operator)} />
              </>
            }
          />
        </>
      ) : (
        <>
          <PageTitle
            back={back}
            title={`Nilai kinerja ${nama}`}
            badge={<StatusBadge modul='kinerja_p3k' status={p.status} />}
            description={`${p.pendidik?.jabatan ?? ''} · ${periode}`}
          />
          <AlasanBukaKembali p={p} />
          <DetailLayout
            main={<NilaiParameter p={p} />}
            aside={
              <>
                <NilaiAkhirPanel p={p} />
                <ProgressPanel steps={progres(p, operator)} />
              </>
            }
          />
        </>
      )}
    </>
  );
}

function progres(p: Penilaian, operator: boolean): ProgressStep[] {
  const ttd = p.status === 'menunggu_ttd';
  const final = p.status === 'final';
  return [
    { label: 'Nilai BerAKHLAK diisi', state: p.status === 'draf' ? 'current' : 'done' },
    { label: 'Dokumen dibuat', state: ttd || final ? 'done' : 'todo' },
    {
      label: 'Cetak & antar ke Sudin',
      note: operator ? 'Di luar sistem · Anda' : 'Di luar sistem',
      state: final ? 'done' : ttd ? 'current' : 'todo'
    },
    {
      label: 'Tanda tangan basah Pejabat Penilai',
      note: 'Di luar sistem',
      state: final ? 'done' : 'todo'
    },
    { label: 'Unggah hasil pindai · Final', state: final ? 'done' : 'todo' }
  ];
}

function NilaiAkhirPanel({ p }: { p: Penilaian }) {
  return (
    <Panel className='flex flex-col gap-2 p-5'>
      <PanelTitle>Nilai akhir</PanelTitle>
      <NilaiBesar nilai={p.nilai_akhir} predikat={p.predikat} />
    </Panel>
  );
}

function NilaiParameter({ p }: { p: Penilaian }) {
  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle sub={`${p.parameter_terisi} dari 7 parameter terisi`}>Nilai BerAKHLAK</PanelTitle>
      <InfoGrid
        columns={3}
        items={PARAMETER.map((x) => ({ label: x.label, value: p.nilai[x.key] ?? '—' }))}
      />
    </Panel>
  );
}

/** Pratinjau PDF dokumen sistem (blob ber-token) + tombol unduh (KP3). */
function PratinjauDokumen({ p }: { p: Penilaian }) {
  const doc = p.dokumen_sistem!;
  const [src, setSrc] = React.useState<string | null>(null);
  const [gagal, setGagal] = React.useState(false);

  React.useEffect(() => {
    let url: string | null = null;
    let batal = false;
    apiBlob(doc.url)
      .then((b) => {
        if (batal) return;
        url = URL.createObjectURL(b);
        setSrc(url);
      })
      .catch(() => !batal && setGagal(true));
    return () => {
      batal = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.url]);

  return (
    <Panel className='flex flex-col gap-4 p-4'>
      <div className='flex items-center gap-3'>
        <p className='text-ink min-w-0 flex-1 truncate text-sm font-semibold'>{doc.nama_asli}</p>
      </div>
      <div className='bg-sunken flex h-[300px] items-center justify-center overflow-hidden rounded-[12px] sm:h-[420px]'>
        {src ? (
          <PratinjauPdf src={src} title={doc.nama_asli} />
        ) : gagal ? (
          <p className='text-ink-2 text-[13px]'>
            Pratinjau tidak tersedia. Unduh dokumen untuk melihat.
          </p>
        ) : (
          <Lu.LoaderCircle className='text-ink-3 size-6 animate-spin' />
        )}
      </div>
      <div className='flex justify-end'>
        <UnduhButton url={doc.url} filename={doc.nama_asli}>
          Unduh untuk dicetak
        </UnduhButton>
      </div>
    </Panel>
  );
}

/** Kartu "Dokumen … sudah Final" (KP5, juga dipakai di detail). */
export function FinalHero({ p }: { p: Penilaian }) {
  const doc = p.dokumen_ttd ?? p.dokumen_sistem;
  return (
    <div className='border-line bg-surface relative flex w-full items-center gap-6 overflow-hidden rounded-[14px] border bg-gradient-to-r p-6'>
      <div className='flex min-w-0 flex-1 flex-col gap-3'>
        <div className='flex flex-wrap items-center gap-2.5'>
          <Lu.CircleCheck className='text-st-selesai-fg size-5' />
          <h2 className='text-ink text-lg leading-[1.4] font-semibold'>
            Dokumen {p.pendidik?.nama} sudah Final
          </h2>
          <StatusBadge modul='kinerja_p3k' status='final' />
        </div>
        <p className='text-ink-2 text-[13px] leading-[1.4]'>
          Diunggah Staf Sudin pada {tglPanjang(p.difinalkan_at)}. Tersimpan di arsip sekolah dan
          Sudin.
        </p>
        <InfoGrid
          className='w-fit sm:grid-cols-[auto_auto] sm:gap-x-10'
          items={[
            { label: 'Periode', value: `Semester ${p.semester} · ${p.tahun}` },
            { label: 'Nilai akhir', value: nilaiPredikat(p.nilai_akhir, p.predikat) }
          ]}
        />
        {doc && (
          <div className='flex flex-wrap gap-2 pt-1'>
            <UnduhButton url={doc.url} filename={doc.nama_asli}>
              Unduh dokumen Final
            </UnduhButton>
            <LihatButton url={doc.url} variant='secondary' />
          </div>
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src='/teralur/ilustrasi-kinerja-p3k.svg'
        alt=''
        className='hidden h-[130px] w-auto shrink-0 md:block'
      />
    </div>
  );
}
