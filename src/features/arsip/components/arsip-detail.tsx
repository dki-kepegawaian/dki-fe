'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import { Badge } from '@/components/teralur/status-badge';
import {
  DetailLayout,
  ErrorState,
  FileRow,
  PageTitle,
  Panel,
  SkeletonRows,
  SummaryPanel,
  TrButton,
  formatSize
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { PdfFrame, useObjectUrl } from '@/features/surat/components/shared';
import { tglJam, tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import { arsipDetailQuery, arsipKeys } from '../api/queries';
import { getBerkas, lihatLampiran, unduhArsip, unduhLampiran } from '../api/service';
import type { Arsip, DokumenRingkas } from '../api/types';
import { bisaUnggah, kategoriLabel } from './shared';

/** R2 Pratinjau Dokumen Arsip. */
export function ArsipDetailView({ id }: { id: string }) {
  const q = useQuery(arsipDetailQuery(id));
  const a = q.data;
  if (q.isError)
    return (
      <TrPage crumb='Surat & Arsip / Arsip kepegawaian'>
        <PageTitle
          back={{ href: '/dashboard/arsip', label: 'Kembali ke arsip' }}
          title='Dokumen arsip'
        />
        <ErrorState
          title='Dokumen tidak dapat dimuat'
          message={q.error.message}
          onRetry={() => q.refetch()}
        />
      </TrPage>
    );
  if (!a)
    return (
      <TrPage crumb='Surat & Arsip / Arsip kepegawaian'>
        <Panel>
          <SkeletonRows columns={3} />
        </Panel>
      </TrPage>
    );
  return (
    <TrPage crumb={`Surat & Arsip / ${a.pendidik_nama} / ${a.jenis_dokumen}`}>
      <Detail a={a} />
    </TrPage>
  );
}

function Detail({ a }: { a: Arsip }) {
  const { data: me } = useMe();
  const operator = me?.role === 'operator_sekolah';
  // null = ikuti versi terkini, termasuk bila versi baru datang sesudah halaman tampil.
  const [pilihan, setPilihan] = React.useState<number | null>(null);
  const versi = pilihan ?? a.versi_terkini;
  const v = a.versi?.find((x) => x.versi === versi) ?? a.versi?.[0];
  const terkini = versi === a.versi_terkini;

  const berkas = useQuery({
    queryKey: [...arsipKeys.detail(a.id), 'berkas', versi],
    queryFn: () => getBerkas(a.id, versi),
    staleTime: Infinity
  });
  const url = useObjectUrl(berkas.data);
  const [mengunduh, setMengunduh] = React.useState(false);

  const unduh = async () => {
    setMengunduh(true);
    try {
      await unduhArsip(a, v?.dokumen?.nama_asli, versi);
    } catch (e) {
      toast.error('Gagal mengunduh', { description: (e as Error).message });
    } finally {
      setMengunduh(false);
    }
  };

  const namaDepan = a.pendidik_nama.split(',')[0];
  const bolehVersi = bisaUnggah(me?.role) && !(operator && a.sumber_modul);

  return (
    <>
      <PageTitle
        back={{
          href: operator ? '/dashboard/arsip' : `/dashboard/arsip?guru=${a.pendidik_id}`,
          label: operator ? 'Kembali ke arsip dokumen' : `Kembali ke arsip ${namaDepan}`
        }}
        title={a.jenis_dokumen}
        badge={
          terkini ? (
            <Badge tone='selesai'>Versi {versi} · terbaru</Badge>
          ) : (
            <Badge tone='menunggu'>Versi {versi} · lama</Badge>
          )
        }
        description={`${a.pendidik_nama} · kategori ${kategoriLabel(a.kategori)}`}
      />
      <DetailLayout
        main={
          <Panel className='flex flex-col gap-4 p-5'>
            <div className='flex flex-wrap items-center gap-3'>
              <h2 className='text-ink min-w-0 flex-1 truncate text-[15px] leading-[1.4] font-semibold'>
                {v?.dokumen?.nama_asli ?? a.jenis_dokumen}
              </h2>
              <TrButton
                icon={<Lu.Download className='size-4' />}
                loading={mengunduh}
                loadingText='Mengunduh…'
                onClick={unduh}
              >
                Unduh
              </TrButton>
            </div>
            {v?.lampiran && <Lampiran key={versi} id={a.id} versi={versi} dok={v.lampiran} />}
            <PdfFrame
              url={url}
              title={a.jenis_dokumen}
              loading={berkas.isLoading}
              error={
                <ErrorState
                  title='Pratinjau gagal dimuat'
                  message={berkas.error?.message}
                  onRetry={() => berkas.refetch()}
                />
              }
            />
          </Panel>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Nomor dokumen', value: a.nomor },
                {
                  label: 'Tanggal dokumen',
                  value: tglPanjang(a.tanggal_dokumen)
                },
                {
                  label: 'Kategori',
                  value: [
                    kategoriLabel(a.kategori),
                    a.sumber_modul && `dari modul ${a.sumber_modul}`
                  ]
                    .filter(Boolean)
                    .join(' · ')
                },
                { label: 'Keterangan', value: a.keterangan }
              ]}
            />
            <Panel className='flex flex-col gap-4 p-5'>
              <div className='flex items-center justify-between'>
                <h2 className='text-ink text-base leading-[1.4] font-semibold'>Riwayat versi</h2>
                <span className='text-ink-2 text-xs'>{a.versi?.length ?? 0} versi</span>
              </div>
              <ul className='flex flex-col gap-2'>
                {a.versi?.map((x) => {
                  const aktif = x.versi === a.versi_terkini;
                  const dilihat = x.versi === versi;
                  return (
                    <li
                      key={x.versi}
                      className={cn(
                        'flex items-start gap-3 rounded-[12px] px-3 py-3',
                        dilihat ? 'bg-selected' : 'bg-sunken'
                      )}
                    >
                      <span className='bg-surface text-ink flex size-8 shrink-0 items-center justify-center rounded-[8px] text-xs font-semibold'>
                        v{x.versi}
                      </span>
                      <div className='flex min-w-0 flex-1 flex-col leading-[1.4]'>
                        <span className='text-ink text-[13px] font-medium'>
                          {tglJam(x.created_at)}
                        </span>
                        {x.diunggah_oleh && (
                          <span className='text-ink-2 text-xs'>oleh {x.diunggah_oleh}</span>
                        )}
                        {x.catatan && <span className='text-ink-2 text-xs'>{x.catatan}</span>}
                      </div>
                      {aktif && dilihat ? (
                        <Badge tone='selesai'>Aktif</Badge>
                      ) : dilihat ? (
                        <Badge tone='menunggu'>Dilihat</Badge>
                      ) : (
                        <TrButton
                          variant='ghost'
                          size='sm'
                          icon={<Lu.Eye className='size-4' />}
                          onClick={() => setPilihan(x.versi)}
                        >
                          {aktif ? 'Aktif' : 'Lihat'}
                        </TrButton>
                      )}
                    </li>
                  );
                })}
              </ul>
              {bolehVersi && (
                <Link
                  href={`/dashboard/arsip/baru?guru=${a.pendidik_id}&arsip=${a.id}`}
                  className='bg-surface border-line text-ink hover:bg-sunken inline-flex w-fit items-center gap-2 rounded-[10px] border px-4 py-2.5 text-sm leading-[1.4] font-medium'
                >
                  <Lu.Upload className='size-4' />
                  Unggah versi baru
                </Link>
              )}
            </Panel>
          </>
        }
      />
    </>
  );
}

function Lampiran({ id, versi, dok }: { id: string; versi: number; dok: DokumenRingkas }) {
  const [sibuk, setSibuk] = React.useState(false);
  const jalankan = async (fn: () => Promise<void>, gagal: string) => {
    setSibuk(true);
    try {
      await fn();
    } catch (e) {
      toast.error(gagal, { description: (e as Error).message });
    } finally {
      setSibuk(false);
    }
  };
  return (
    <FileRow
      name={dok.nama_asli}
      meta={`Lampiran · ${formatSize(dok.ukuran)}`}
      action={
        <div className='flex flex-wrap items-center gap-1'>
          <TrButton
            variant='ghost'
            size='sm'
            disabled={sibuk}
            icon={<Lu.Eye className='size-4' />}
            onClick={() => jalankan(() => lihatLampiran(id, versi), 'Lampiran gagal dibuka')}
          >
            Lihat lampiran
          </TrButton>
          <TrButton
            variant='ghost'
            size='sm'
            disabled={sibuk}
            icon={<Lu.Download className='size-4' />}
            onClick={() =>
              jalankan(() => unduhLampiran(id, versi, dok.nama_asli), 'Lampiran gagal diunduh')
            }
          >
            Unduh lampiran
          </TrButton>
        </div>
      }
    />
  );
}
