'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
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
  PageTitle,
  Panel,
  PanelTitle,
  Skeleton,
  SummaryPanel,
  TrButton
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { kinerjaKeys, pendidikQuery, penilaianQuery, sekolahQuery } from '../api/queries';
import { buatDokumen, buatDraf, ubahNilai } from '../api/service';
import type { Nilai, Penilaian, Periode } from '../api/types';
import { AlasanBukaKembali } from './buka-kembali';
import {
  desimal,
  hitungNilai,
  kategori,
  NILAI_KOSONG,
  NilaiBesar,
  PARAMETER,
  parsePeriode,
  periodeKoma,
  periodeSekarang,
  statusPegawai
} from './shared';

interface Pegawai {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  jabatan: string;
  sekolahId?: string;
  sekolahNama?: string;
}

function Memuat() {
  return (
    <div className='flex flex-col gap-4'>
      <Skeleton className='h-7 w-[360px]' />
      <Skeleton className='h-3 w-[240px]' />
      <Panel className='h-[420px]' />
    </div>
  );
}

function Galat({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (error instanceof ApiError && error.status === 404)
    return (
      <EmptyState
        title='Data tidak ditemukan'
        description='Pegawai atau penilaian ini tidak ada atau di luar sekolah Anda.'
      />
    );
  return <ErrorState message={(error as Error | null)?.message} onRetry={onRetry} />;
}

/** /dashboard/kinerja-p3k/[id]/nilai — draf yang sudah ada. */
export function NilaiDrafView({ id }: { id: string }) {
  const router = useRouter();
  const q = useQuery(penilaianQuery(id));
  const p = q.data;
  React.useEffect(() => {
    if (p && p.status !== 'draf') router.replace(`/dashboard/kinerja-p3k/${p.id}`);
  }, [p, router]);
  if (q.isLoading) return <Memuat />;
  if (q.isError || !p) return <Galat error={q.error} onRetry={() => q.refetch()} />;
  if (p.status !== 'draf') return <Memuat />;
  return (
    <NilaiForm
      penilaian={p}
      periode={{ tahun: p.tahun, semester: p.semester }}
      pegawai={{
        ...p.pendidik!,
        sekolahId: p.sekolah?.id,
        sekolahNama: p.sekolah?.nama
      }}
    />
  );
}

/** /dashboard/kinerja-p3k/nilai?pegawai=…&periode=2026-2 — pegawai belum dinilai. */
export function NilaiBaruView() {
  const params = useSearchParams();
  const pegawaiId = params.get('pegawai') ?? '';
  const periode = parsePeriode(params.get('periode')) ?? periodeSekarang();
  const q = useQuery({ ...pendidikQuery(pegawaiId), enabled: !!pegawaiId });
  if (!pegawaiId)
    return (
      <EmptyState
        title='Pegawai belum dipilih'
        description='Pilih pegawai dari daftar Kinerja P3K PW.'
        action={
          <Link
            href='/dashboard/kinerja-p3k'
            className='text-action text-sm font-medium hover:underline'
          >
            Buka daftar pegawai
          </Link>
        }
      />
    );
  if (q.isLoading) return <Memuat />;
  if (q.isError || !q.data) return <Galat error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;
  return (
    <NilaiForm
      periode={periode}
      pegawai={{ ...d, sekolahId: d.sekolah?.id, sekolahNama: d.sekolah?.nama }}
    />
  );
}

function NilaiForm({
  penilaian,
  periode,
  pegawai
}: {
  penilaian?: Penilaian;
  periode: Periode;
  pegawai: Pegawai;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const sekolah = useQuery({
    ...sekolahQuery(pegawai.sekolahId ?? ''),
    enabled: !!pegawai.sekolahId
  });
  const [nilai, setNilai] = React.useState<Nilai>(penilaian?.nilai ?? NILAI_KOSONG);
  const [showErr, setShowErr] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const hasil = hitungNilai(nilai);
  const kosong = PARAMETER.filter((p) => nilai[p.key] === null);
  const operator = me?.role === 'operator_sekolah';

  // Draf yang sudah tersimpan dipakai lagi bila langkah sesudahnya gagal dan diulang.
  const drafId = React.useRef(penilaian?.id);
  const simpan = async (): Promise<Penilaian> => {
    const isi = Object.fromEntries(Object.entries(nilai).filter(([, v]) => v !== null));
    if (drafId.current) return ubahNilai(drafId.current, isi);
    const r = await buatDraf({ ...periode, pendidik_id: pegawai.id, nilai: isi });
    drafId.current = r.id;
    void qc.invalidateQueries({ queryKey: kinerjaKeys.all });
    return r;
  };

  const draf = useMutation({
    mutationFn: simpan,
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: kinerjaKeys.all });
      toast.success('Draf tersimpan', { description: `${r.nomor} · ${pegawai.nama}` });
      if (!penilaian) router.replace(`/dashboard/kinerja-p3k/${r.id}/nilai`);
    },
    onError: (e) =>
      toast.error('Draf gagal disimpan', {
        description: e instanceof ApiError ? e.message : undefined
      })
  });

  const dokumen = useMutation({
    mutationFn: async () => buatDokumen((await simpan()).id),
    onSuccess: (r) => {
      setConfirm(false);
      qc.invalidateQueries({ queryKey: kinerjaKeys.all });
      toast.success('Dokumen penilaian dibuat', { description: `${r.nomor} · ${pegawai.nama}` });
      router.push(`/dashboard/kinerja-p3k/${r.id}`);
    },
    onError: (e) => {
      setConfirm(false);
      toast.error('Dokumen gagal dibuat', {
        description: e instanceof ApiError ? e.message : undefined
      });
    }
  });

  const mintaDokumen = () => {
    if (kosong.length > 0) {
      setShowErr(true);
      return;
    }
    setConfirm(true);
  };

  return (
    <>
      <Crumb
        trail={`Kinerja P3K PW / Semester ${periode.semester} ${periode.tahun} / ${pegawai.nama}`}
      />
      <PageTitle
        back={{ href: '/dashboard/kinerja-p3k', label: 'Kembali ke daftar pegawai' }}
        title={`Nilai kinerja ${pegawai.nama}`}
        badge={<StatusBadge modul='kinerja_p3k' status='draf' />}
        description={`${pegawai.jabatan} · ${periodeKoma(periode)}`}
      />
      {penilaian && <AlasanBukaKembali p={penilaian} />}
      <DetailLayout
        main={
          <Panel className='flex flex-col gap-4'>
            <PanelTitle sub='Skala 1–5: 1 Sangat kurang · 2 Kurang · 3 Cukup · 4 Baik · 5 Sangat baik. Pilih satu nilai per parameter.'>
              Nilai BerAKHLAK
            </PanelTitle>
            <div className='flex flex-col'>
              {PARAMETER.map((p) => {
                const v = nilai[p.key];
                const err = showErr && v === null;
                return (
                  <div
                    key={p.key}
                    className='border-line flex flex-col gap-3 border-t py-4 sm:flex-row sm:items-center'
                  >
                    <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
                      <p className='text-ink text-sm font-semibold'>{p.label}</p>
                      <p className='text-ink-2 text-xs'>{p.description}</p>
                      {err && (
                        <p className='text-st-ditolak-fg mt-0.5 flex items-center gap-1 text-xs'>
                          <Lu.CircleAlert className='size-3.5' />
                          Wajib diisi (1–5)
                        </p>
                      )}
                    </div>
                    <div className='flex gap-2' role='radiogroup' aria-label={p.label}>
                      {[1, 2, 3, 4, 5].map((n) => {
                        const active = v === n;
                        return (
                          <button
                            key={n}
                            type='button'
                            role='radio'
                            aria-checked={active}
                            aria-label={`${p.label} ${n}`}
                            disabled={!operator}
                            onClick={() => setNilai((s) => ({ ...s, [p.key]: n }))}
                            className={cn(
                              'text-ink flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] border text-sm font-medium transition-colors disabled:cursor-not-allowed',
                              active
                                ? 'bg-selected border-focus text-action font-semibold'
                                : 'bg-surface border-line hover:bg-sunken'
                            )}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            {operator && (
              <div className='border-line flex flex-wrap justify-end gap-3 border-t pt-4'>
                <TrButton
                  variant='secondary'
                  icon={<Lu.Save className='size-4' />}
                  loading={draf.isPending}
                  loadingText='Menyimpan…'
                  disabled={dokumen.isPending || hasil.terisi === 0}
                  onClick={() => draf.mutate()}
                >
                  Simpan draf
                </TrButton>
                <TrButton
                  icon={<Lu.FileText className='size-4' />}
                  disabled={kosong.length > 0 || draf.isPending}
                  onClick={mintaDokumen}
                  className='disabled:bg-sunken disabled:text-ink-2 disabled:opacity-100'
                >
                  Buat dokumen penilaian
                </TrButton>
              </div>
            )}
          </Panel>
        }
        aside={
          <>
            <Panel className='flex flex-col gap-3 p-5'>
              <PanelTitle>Nilai akhir terhitung</PanelTitle>
              <NilaiBesar nilai={hasil.nilai} predikat={hasil.predikat?.label} />
              <p className='text-ink-2 text-xs leading-[1.5]'>
                {hasil.terisi === 7
                  ? 'Rata-rata ketujuh parameter.'
                  : `Rata-rata ${hasil.terisi} parameter yang terisi. Dihitung ulang setelah ketujuh parameter terisi.`}
              </p>
              <div className='border-line flex items-center justify-between border-t pt-3 text-xs'>
                <span className='text-ink font-medium'>Kategori</span>
                <span className='text-ink-2'>{kategori(hasil.predikat?.label)}</span>
              </div>
            </Panel>
            {kosong.length > 0 && (
              <Callout
                tone='warning'
                title={`${kosong.length} parameter belum diisi`}
                className='rounded-[14px]'
              >
                {kosong.map((p) => p.label).join(', ')} wajib diisi dengan nilai 1–5 sebelum dokumen
                penilaian dapat dibuat.
              </Callout>
            )}
            <SummaryPanel
              title='Data pegawai'
              items={[
                { label: 'Nama', value: pegawai.nama },
                {
                  label: 'Status',
                  value: statusPegawai(pegawai.nip, pegawai.status_kepegawaian)
                },
                { label: 'Unit kerja', value: pegawai.sekolahNama },
                {
                  label: 'Pejabat Penilai',
                  value: `Kepala Sudin Pendidikan ${sekolah.data?.sudin?.nama ?? ''}`.trim()
                }
              ]}
            />
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Buat dokumen penilaian?'
        items={[
          { label: 'Pegawai', value: `${pegawai.nama} · ${pegawai.jabatan}` },
          { label: 'Periode', value: periodeKoma(periode) },
          {
            label: 'Nilai akhir',
            value: `${desimal(hasil.nilai)} · ${hasil.predikat?.label ?? ''}`
          }
        ]}
        consequence='Nilai terkunci setelah dokumen dibuat. Cetak dokumen, lalu antar ke Sudin untuk ditandatangani Pejabat Penilai.'
        confirmLabel='Ya, buat dokumen'
        loadingText='Membuat…'
        loading={dokumen.isPending}
        onConfirm={() => dokumen.mutate()}
      />
    </>
  );
}
