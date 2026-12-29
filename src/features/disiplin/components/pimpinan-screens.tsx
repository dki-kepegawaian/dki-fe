'use client';

// DS6 Tetapkan keputusan hukuman (pimpinan) + konfirmasi 486:28766, dan daftar "Keputusan" (B1).

import { useQueries, useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { StatusBadge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  PageTitle,
  Panel,
  Pager,
  PersonCell,
  RowLink,
  TableFooter,
  TrButton,
  TrTable,
  TrTextarea
} from '@/components/teralur/ui';
import { tgl } from '@/lib/format';
import { disiplinDetailQuery, disiplinListQuery } from '../api/queries';
import { tetapkanKeputusan } from '../api/service';
import type { Disiplin, KeputusanPimpinan, Tingkat } from '../api/types';
import { LABEL_BERKAS, TINGKAT, hukumanByTingkat, tingkatLabel } from '../constants';
import {
  AksesTerbatas,
  BerkasItem,
  CardTitle,
  KasusHeader,
  ProgresDisiplin,
  RingkasanPegawai,
  Segmented,
  berkasJenis,
  useKasusMutation
} from './parts';
import { Info } from './staf-screens';

export function KeputusanScreen({ d }: { d: Disiplin }) {
  const r = d.rekomendasi;
  const [keputusan, setKeputusan] = React.useState<KeputusanPimpinan['keputusan']>('setujui');
  const [tingkat, setTingkat] = React.useState<Tingkat | undefined>(r?.tingkat);
  const [jenis, setJenis] = React.useState('');
  const [catatan, setCatatan] = React.useState('');
  const [err, setErr] = React.useState<Record<string, string>>({});
  const [confirm, setConfirm] = React.useState(false);

  const m = useKasusMutation(
    d,
    () =>
      tetapkanKeputusan(d.id, {
        keputusan,
        tingkat: keputusan === 'ubah' ? tingkat : undefined,
        jenis_hukuman: keputusan === 'ubah' ? jenis : undefined,
        catatan: catatan.trim() || undefined
      }),
    keputusan === 'kembalikan' ? 'Kasus dikembalikan untuk telaah' : 'Keputusan ditetapkan',
    () => setConfirm(false)
  );

  const submit = () => {
    const e: Record<string, string> = {};
    if (keputusan === 'ubah') {
      if (!tingkat) e.tingkat = 'Pilih tingkat hukuman.';
      if (!jenis) e.jenis = 'Pilih jenis hukuman.';
      if (!catatan.trim()) e.catatan = 'Tulis alasan perubahan.';
    }
    if (keputusan === 'kembalikan' && !catatan.trim()) e.catatan = 'Tulis hal yang perlu ditelaah.';
    setErr(e);
    if (!Object.keys(e).length) setConfirm(true);
  };

  const finalTingkat = keputusan === 'ubah' ? tingkat : r?.tingkat;
  const finalJenis =
    keputusan === 'ubah'
      ? hukumanByTingkat(tingkat).find((h) => h.value === jenis)?.label
      : r?.jenis_hukuman_label;

  const dokumen = berkasJenis(
    d,
    'bap',
    'kelengkapan',
    'bukti_awal',
    'bukti_tambahan',
    'tanggapan_pegawai'
  );
  const riwayat = d.riwayat_hukuman ?? [];

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader
        d={d}
        title='Tetapkan keputusan hukuman'
        back={{ href: '/dashboard/keputusan', label: 'Kembali ke keputusan menunggu' }}
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <CardTitle
                action={
                  <span className='text-ink-2 text-xs'>
                    Diajukan {r?.oleh?.nama} · {tgl(r?.at)}
                  </span>
                }
              >
                Rekomendasi dari admin Sudin
              </CardTitle>
              <div className='grid gap-4 sm:grid-cols-[150px_1fr]'>
                <Info label='Tingkat hukuman' value={tingkatLabel(r?.tingkat)} />
                <Info label='Jenis hukuman' value={r?.jenis_hukuman_label} />
              </div>
              <div className='grid gap-4 sm:grid-cols-2'>
                <Info label='Dugaan terbukti' value={r?.dugaan_terbukti} />
                <Info label='Dasar' value={r?.dasar_hukum} />
              </div>
              {r?.ringkasan_fakta && (
                <Info
                  label='Ringkasan fakta'
                  value={
                    <span className='font-normal whitespace-pre-line'>{r.ringkasan_fakta}</span>
                  }
                />
              )}
              <div className='bg-sunken flex flex-col gap-1 rounded-[12px] p-3'>
                <p className='text-ink-2 text-xs'>Justifikasi</p>
                <p className='text-ink text-[13px] leading-[1.6] whitespace-pre-line'>
                  {r?.justifikasi}
                </p>
              </div>
            </Panel>

            <Panel className='flex flex-col gap-3'>
              <CardTitle>Dokumen pendukung</CardTitle>
              {dokumen.length === 0 ? (
                <p className='text-ink-2 text-[13px]'>Belum ada dokumen.</p>
              ) : (
                dokumen.map((b) => (
                  <BerkasItem
                    key={b.id}
                    berkas={b}
                    title={LABEL_BERKAS[b.jenis] ?? b.nama_asli}
                    meta={`${b.nama_asli} · ${tgl(b.created_at)}`}
                  />
                ))
              )}
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <CardTitle>Keputusan pimpinan</CardTitle>
              <Field label='Keputusan'>
                <Segmented
                  value={keputusan}
                  onChange={setKeputusan}
                  options={[
                    { value: 'setujui', label: 'Setujui rekomendasi' },
                    { value: 'ubah', label: 'Ubah tingkat hukuman' },
                    { value: 'kembalikan', label: 'Kembalikan untuk telaah' }
                  ]}
                />
              </Field>
              {keputusan === 'ubah' && (
                <div className='grid gap-4 sm:grid-cols-[auto_1fr]'>
                  <Field label='Tingkat hukuman' error={err.tingkat}>
                    <Segmented
                      options={TINGKAT}
                      value={tingkat}
                      invalid={!!err.tingkat}
                      onChange={(t) => {
                        setTingkat(t);
                        setJenis('');
                      }}
                    />
                  </Field>
                  <Field label='Jenis hukuman' required error={err.jenis}>
                    <TrSelect
                      value={jenis}
                      invalid={!!err.jenis}
                      onChange={(e) => setJenis(e.target.value)}
                    >
                      <option value=''>Pilih jenis hukuman</option>
                      {hukumanByTingkat(tingkat).map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </TrSelect>
                  </Field>
                </div>
              )}
              <Field
                label='Catatan pimpinan'
                required={keputusan !== 'setujui'}
                error={err.catatan}
              >
                <TrTextarea
                  rows={2}
                  maxLength={2000}
                  value={catatan}
                  invalid={!!err.catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                />
              </Field>
              <div className='flex justify-end'>
                <TrButton
                  icon={
                    keputusan === 'kembalikan' ? (
                      <Lu.Undo2 className='size-4' />
                    ) : (
                      <Lu.Check className='size-4' />
                    )
                  }
                  onClick={submit}
                >
                  {keputusan === 'kembalikan' ? 'Kembalikan untuk telaah' : 'Tetapkan keputusan'}
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <RingkasanPegawai
              d={d}
              extra={[
                {
                  label: 'Riwayat hukuman',
                  value: riwayat.length
                    ? riwayat.map((h) => (
                        <span key={h.id} className='block'>
                          {h.nomor} · {tingkatLabel(h.tingkat)} · {tgl(h.tanggal_keputusan)}
                        </span>
                      ))
                    : 'Tidak ada'
                }
              ]}
            />
            <ProgresDisiplin d={d} peran='pimpinan' />
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={
          keputusan === 'kembalikan' ? 'Kembalikan untuk telaah?' : 'Tetapkan keputusan hukuman?'
        }
        items={
          keputusan === 'kembalikan'
            ? [
                {
                  label: 'Pegawai',
                  value: [d.pendidik?.nama, d.nomor].filter(Boolean).join(' · ')
                },
                { label: 'Catatan pimpinan', value: catatan }
              ]
            : [
                {
                  label: 'Pegawai',
                  value: [d.pendidik?.nama, d.nomor].filter(Boolean).join(' · ')
                },
                { label: 'Tingkat hukuman', value: tingkatLabel(finalTingkat) },
                { label: 'Jenis hukuman', value: finalJenis },
                { label: 'Dasar', value: r?.dasar_hukum }
              ]
        }
        consequence={
          keputusan === 'kembalikan'
            ? 'Kasus kembali ke tahap pemeriksaan dan admin Sudin menyusun ulang rekomendasi.'
            : 'Keputusan dicatat sebagai Sanksi Ditetapkan dan staf Sudin diberi tahu. Keputusan tidak dapat dibatalkan.'
        }
        confirmLabel={keputusan === 'kembalikan' ? 'Ya, kembalikan' : 'Ya, tetapkan keputusan'}
        loading={m.isPending}
        onConfirm={() => m.mutate(undefined)}
      />
    </div>
  );
}

/* ================================================================ Keputusan menunggu (B1) */

export function KeputusanListView() {
  const [page, setPage] = React.useState(1);
  const list = useQuery(disiplinListQuery({ status: 'menunggu_keputusan', page, per_page: 20 }));
  const rows = list.data?.data;
  // Daftar tidak memuat rekomendasi; ambil detail per kasus untuk kolom "Usulan tim pemeriksa".
  const details = useQueries({
    queries: (rows ?? []).map((r) => disiplinDetailQuery(r.id))
  });
  const detail = (id: string) => details.find((q) => q.data?.id === id)?.data;
  const sejak = (id: string, fallback: string) => {
    const h = detail(id)
      ?.riwayat?.filter((x) => x.ke_status === 'menunggu_keputusan')
      .at(-1);
    return h?.created_at ?? detail(id)?.rekomendasi?.at ?? fallback;
  };

  const columns: Column<Disiplin>[] = [
    {
      key: 'kasus',
      header: 'Kasus',
      width: 'flex',
      cell: (r) => <PersonCell large name={r.nomor} sub={r.sekolah?.nama} />
    },
    {
      key: 'usulan',
      header: 'Usulan tim pemeriksa',
      width: 'flex',
      cell: (r) => {
        const rk = detail(r.id)?.rekomendasi;
        return rk ? (
          <PersonCell
            large
            name={`Hukuman disiplin ${tingkatLabel(rk.tingkat).toLowerCase()}`}
            sub={rk.jenis_hukuman_label}
          />
        ) : (
          <span className='text-ink-3'>Memuat…</span>
        );
      }
    },
    {
      key: 'sejak',
      header: 'Menunggu sejak',
      width: 150,
      cell: (r) => tgl(sejak(r.id, r.updated_at))
    },
    {
      key: 'status',
      header: 'Status',
      width: 200,
      cell: (r) => <StatusBadge modul='disiplin' status={r.status} />
    },
    {
      key: 'aksi',
      header: '',
      width: 80,
      align: 'right',
      cell: (r) => <RowLink href={`/dashboard/disiplin/${r.id}`}>Tinjau</RowLink>
    }
  ];

  const pg = list.data?.pagination;
  return (
    <div className='flex w-full flex-col gap-5'>
      <PageTitle
        title='Keputusan'
        description='Kasus disiplin yang menunggu keputusan Anda sebagai pejabat berwenang.'
      />
      <Panel className='flex flex-col gap-4'>
        <div className='flex flex-wrap items-center gap-3'>
          <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Keputusan</h2>
          <AksesTerbatas />
          <div className='flex-1' />
          {pg && <span className='text-ink-2 text-xs'>{pg.total} kasus disiplin</span>}
        </div>
        {list.isError ? (
          <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
        ) : (
          <TrTable
            bare
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            loading={list.isPending}
            empty={
              <EmptyState
                icon={<Lu.CircleCheck className='size-5' />}
                title='Tidak ada keputusan menunggu'
                description='Kasus yang diajukan admin Sudin untuk ditetapkan akan tampil di sini.'
              />
            }
          />
        )}
        {pg && pg.max_page > 1 ? (
          <Pager
            page={pg.page}
            maxPage={pg.max_page}
            total={pg.total}
            shown={rows?.length ?? 0}
            onPage={setPage}
          />
        ) : (
          <TableFooter>
            Identitas guru hanya tampil di halaman kasus untuk pejabat berwenang.
          </TableFooter>
        )}
      </Panel>
    </div>
  );
}
