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
  PageTitle,
  Panel,
  PanelTitle,
  PersonCell,
  type ProgressStep,
  ProgressPanel,
  SkeletonRows,
  SummaryPanel,
  TableFooter,
  TrButton,
  TrInput,
  TrTable
} from '@/components/teralur/ui';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { jam, nip, tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  anjabKeys,
  pendidikQuery,
  periodeQuery,
  sekolahListQuery,
  sekolahQuery
} from '../api/queries';
import {
  hapusGuru,
  kirimPembaruan,
  tambahGuru,
  ubahGuru,
  updateKelompok,
  updateRombel
} from '../api/service';
import type { AnjabSekolah, Guru, Kelompok, Periode, Rombel } from '../api/types';
import { sisaHari } from '../periode';
import { PeriodeSwitcher } from './periode-switcher';
import { TINGKAT, desimal, kelas, usePeriodeAktif } from './shared';

/** A4 untuk operator: data Anjab sekolahnya pada periode terbaru. */
export function OperatorHome() {
  const { list, items, aktif, saatIni, setPeriodeId } = usePeriodeAktif(true);
  const sekolah = useQuery({
    ...sekolahListQuery({ periode_id: aktif?.id, per_page: 1 }),
    enabled: !!aktif
  });
  const row = sekolah.data?.data[0];

  if (list.isLoading || (aktif && sekolah.isLoading))
    return (
      <TrPage crumb='Analisis Jabatan'>
        <Panel>
          <SkeletonRows />
        </Panel>
      </TrPage>
    );
  const err = list.error || sekolah.error;
  const pemilih = aktif && saatIni && (
    <PeriodeSwitcher items={items} aktif={aktif} saatIni={saatIni} onChange={setPeriodeId} />
  );
  if (err)
    return (
      <TrPage crumb='Analisis Jabatan'>
        <Panel>
          <ErrorState
            message={err instanceof ApiError ? err.message : undefined}
            onRetry={() => {
              void list.refetch();
              void sekolah.refetch();
            }}
          />
        </Panel>
      </TrPage>
    );
  if (!row)
    return (
      <TrPage crumb='Analisis Jabatan'>
        <PageTitle title='Perbarui rombel & data guru' />
        {pemilih}
        <Panel>
          <EmptyState
            icon={<Lu.ChartColumn className='size-5' />}
            title='Belum ada masa pembaruan Anjab'
            description='Anda akan menerima notifikasi saat Sudin membuka masa pembaruan rombel dan data guru.'
          />
        </Panel>
      </TrPage>
    );
  return <PerbaruiView id={row.id} back={false} pemilih={pemilih} />;
}

/** A4 · Perbarui Rombel & Guru (operator sekolah). */
export function PerbaruiView({
  id,
  back = true,
  pemilih
}: {
  id: string;
  back?: boolean;
  pemilih?: React.ReactNode;
}) {
  const detail = useQuery(sekolahQuery(id));
  const periode = useQuery({
    ...periodeQuery(detail.data?.periode_id ?? ''),
    enabled: !!detail.data
  });
  const crumb = `Analisis Jabatan / Pembaruan ${detail.data?.tahun_ajaran ?? ''}`.trim();
  const err = detail.error || periode.error;
  return (
    <TrPage crumb={crumb}>
      {detail.isLoading || periode.isLoading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : err || !detail.data || !periode.data ? (
        <Panel>
          <ErrorState
            message={err instanceof ApiError ? err.message : undefined}
            onRetry={() => {
              void detail.refetch();
              void periode.refetch();
            }}
          />
        </Panel>
      ) : (
        <Perbarui
          key={detail.data.id}
          data={detail.data}
          periode={periode.data}
          back={back}
          pemilih={pemilih}
        />
      )}
    </TrPage>
  );
}

type RombelForm = Record<number, { rombel: string; siswa: string }>;

function toForm(tingkat: number[], rows: Rombel[] = []): RombelForm {
  const out: RombelForm = {};
  for (const t of tingkat) {
    const r = rows.find((x) => x.tingkat === t);
    out[t] = {
      rombel: r ? String(r.jumlah_rombel) : '',
      siswa: r ? String(r.jumlah_siswa) : ''
    };
  }
  return out;
}

function toRombel(f: RombelForm): Rombel[] {
  return Object.entries(f).map(([t, v]) => ({
    tingkat: Number(t),
    jumlah_rombel: Number(v.rombel) || 0,
    jumlah_siswa: Number(v.siswa) || 0
  }));
}

const validRombel = (f: RombelForm) =>
  Object.values(f).every((v) => {
    const r = Number(v.rombel || 0);
    const s = Number(v.siswa || 0);
    return Number.isInteger(r) && r >= 0 && r <= 200 && Number.isInteger(s) && s >= 0 && s <= 20000;
  });

/** Jumlah kelompok belajar per `mapel|tingkat`. */
type KelompokForm = Record<string, string>;
const kunciKelompok = (mapel: string, tingkat: number) => `${mapel}|${tingkat}`;

const validKelompok = (f: KelompokForm) =>
  Object.values(f).every((v) => {
    const n = Number(v || 0);
    return Number.isInteger(n) && n >= 0 && n <= 200;
  });

function Perbarui({
  data,
  periode,
  back,
  pemilih
}: {
  data: AnjabSekolah;
  periode: Periode;
  back: boolean;
  pemilih?: React.ReactNode;
}) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const id = data.id;
  const jenjang = data.sekolah.jenjang;
  const tingkat = React.useMemo(() => {
    const base = TINGKAT[jenjang] ?? [];
    const extra = (data.rombel ?? []).map((r) => r.tingkat).filter((t) => !base.includes(t));
    return [...base, ...extra].sort((a, b) => a - b);
  }, [jenjang, data.rombel]);

  const editable =
    me?.role === 'operator_sekolah' &&
    periode.terkunci &&
    sisaHari(periode.tanggal_tutup) >= 0 &&
    (data.status === 'draf' || data.status === 'dikembalikan');

  const [rombel, setRombel] = React.useState<RombelForm>(() => toForm(tingkat, data.rombel));
  const [dirty, setDirty] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<Date | null>(null);
  const [tambahOpen, setTambahOpen] = React.useState(false);
  const [hapus, setHapus] = React.useState<Guru | null>(null);
  const [kirimOpen, setKirimOpen] = React.useState(false);

  const pilihan = React.useMemo(
    () => (periode.beban ?? []).filter((b) => b.jenjang === jenjang && b.pilihan && b.jp > 0),
    [periode.beban, jenjang]
  );
  const mapelPilihan = [...new Set(pilihan.map((b) => b.mapel))];
  const tingkatPilihan = tingkat.filter((t) => pilihan.some((b) => b.tingkat === t));
  const [kelompok, setKelompok] = React.useState<KelompokForm>(() =>
    Object.fromEntries(
      (data.kelompok ?? []).map((k) => [kunciKelompok(k.mapel, k.tingkat), String(k.jumlah)])
    )
  );
  const [kelompokDirty, setKelompokDirty] = React.useState(false);
  const toKelompok = React.useCallback(
    (f: KelompokForm): Kelompok[] =>
      pilihan.map((b) => ({
        mapel: b.mapel,
        tingkat: b.tingkat,
        jumlah: Number(f[kunciKelompok(b.mapel, b.tingkat)]) || 0
      })),
    [pilihan]
  );

  const setDetail = (d: AnjabSekolah) => {
    qc.setQueryData(anjabKeys.detail(id), d);
    void qc.invalidateQueries({ queryKey: [...anjabKeys.sekolah(), 'list'] });
  };

  const simpanRombel = useMutation({
    mutationFn: (f: RombelForm) => updateRombel(id, toRombel(f)),
    onSuccess: (d) => {
      setDetail(d);
      setDirty(false);
      setSavedAt(new Date());
    },
    onError: (e) => toast.error('Gagal menyimpan rombel', { description: e.message })
  });

  // Simpan otomatis 0,8 detik setelah operator berhenti mengetik.
  const mutateRombel = simpanRombel.mutate;
  React.useEffect(() => {
    if (!dirty || !validRombel(rombel)) return;
    const t = setTimeout(() => mutateRombel(rombel), 800);
    return () => clearTimeout(t);
  }, [rombel, dirty, mutateRombel]);

  const simpanKelompok = useMutation({
    mutationFn: (f: KelompokForm) => updateKelompok(id, toKelompok(f)),
    onSuccess: (d) => {
      setDetail(d);
      setKelompokDirty(false);
      setSavedAt(new Date());
    },
    onError: (e) => toast.error('Gagal menyimpan kelompok belajar', { description: e.message })
  });
  const mutateKelompok = simpanKelompok.mutate;
  React.useEffect(() => {
    if (!kelompokDirty || !validKelompok(kelompok)) return;
    const t = setTimeout(() => mutateKelompok(kelompok), 800);
    return () => clearTimeout(t);
  }, [kelompok, kelompokDirty, mutateKelompok]);

  const ubah = useMutation({
    mutationFn: (v: { guru: Guru; mapel_riil: string; jp_riil: number }) =>
      ubahGuru(id, v.guru.id, { mapel_riil: v.mapel_riil, jp_riil: v.jp_riil }),
    onSuccess: (d) => {
      setDetail(d);
      setSavedAt(new Date());
    },
    onError: (e) => toast.error('Gagal menyimpan data guru', { description: e.message })
  });

  const hapusMut = useMutation({
    mutationFn: (g: Guru) => hapusGuru(id, g.id),
    onSuccess: (d, g) => {
      setDetail(d);
      setHapus(null);
      toast.success('Guru dihapus dari daftar', {
        description: `${g.nama} · ${data.sekolah.nama}`
      });
    },
    onError: (e) => toast.error('Gagal menghapus guru', { description: e.message })
  });

  const kirim = useMutation({
    mutationFn: async () => {
      if (dirty) await updateRombel(id, toRombel(rombel));
      if (kelompokDirty) await updateKelompok(id, toKelompok(kelompok));
      return kirimPembaruan(id);
    },
    onSuccess: (d) => {
      setDetail(d);
      setDirty(false);
      setKelompokDirty(false);
      setKirimOpen(false);
      void qc.invalidateQueries({ queryKey: anjabKeys.all });
      toast.success('Pembaruan terkirim', {
        description: `Kiriman ke-${d.kiriman_ke} · ${d.sekolah.nama}`
      });
    },
    onError: (e) => toast.error('Gagal mengirim pembaruan', { description: e.message })
  });

  const mapelOpsi = React.useMemo(() => {
    const s = new Set<string>();
    if (jenjang === 'SD') s.add('Guru Kelas');
    for (const b of periode.beban ?? []) if (b.jenjang === jenjang) s.add(b.mapel);
    for (const g of data.guru ?? []) {
      if (g.mapel_sk) s.add(g.mapel_sk);
      if (g.mapel_riil) s.add(g.mapel_riil);
    }
    return [...s].sort((a, b) => a.localeCompare(b, 'id'));
  }, [jenjang, periode.beban, data.guru]);

  const guru = data.guru ?? [];
  const hasil = data.hasil;
  const totalRombel = toRombel(rombel).reduce((a, r) => a + r.jumlah_rombel, 0);
  const totalSiswa = toRombel(rombel).reduce((a, r) => a + r.jumlah_siswa, 0);
  const pensiun = guru.filter((g) => !g.dihitung).length;

  const guruColumns: Column<Guru>[] = [
    {
      key: 'guru',
      header: 'Guru',
      width: 'flex',
      cell: (g) => (
        <div className='flex min-w-[220px] flex-col gap-0.5 self-start'>
          <PersonCell
            large
            name={<span className={cn(!g.dihitung && 'text-ink-2')}>{g.nama}</span>}
            sub={
              g.nip
                ? [nip(g.nip), g.golongan].filter(Boolean).join(' · ')
                : `${statusLabel(g.status_kepegawaian)} · tanpa NIP`
            }
          />
          {!g.dihitung && (
            <p className='text-ink-2 flex items-start gap-1 text-xs'>
              <Lu.CircleAlert className='mt-px size-3.5 shrink-0' />
              Pensiun {g.tmt_pensiun ? `TMT ${tgl(g.tmt_pensiun)}` : ''} · dikeluarkan dari
              perhitungan
            </p>
          )}
        </div>
      )
    },
    {
      key: 'sk',
      header: 'Mapel menurut SK',
      width: 150,
      cell: (g) => <span className='self-start'>{g.mapel_sk}</span>
    },
    {
      key: 'riil',
      header: 'Mapel riil',
      width: 200,
      cell: (g) =>
        editable && g.dihitung ? (
          <div className='flex flex-col items-start gap-1.5 self-start'>
            <select
              aria-label={`Mapel riil ${g.nama}`}
              value={g.mapel_riil}
              disabled={ubah.isPending && ubah.variables?.guru.id === g.id}
              onChange={(e) =>
                ubah.mutate({
                  guru: g,
                  mapel_riil: e.target.value,
                  jp_riil: g.jp_riil
                })
              }
              className={cn(
                'text-ink w-[170px] cursor-pointer rounded-[8px] border px-2.5 py-1.5 text-[13px] outline-none',
                g.mapel_riil !== g.mapel_sk
                  ? 'border-st-tindakan-fg bg-st-tindakan-bg'
                  : 'border-control bg-surface'
              )}
            >
              {mapelOpsi.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            {g.mapel_riil !== g.mapel_sk && <Badge tone='tindakan'>Beda dengan SK</Badge>}
          </div>
        ) : (
          <div className='flex flex-col items-start gap-1.5 self-start'>
            <span className={cn(!g.dihitung && 'text-ink-2')}>{g.mapel_riil}</span>
            {g.dihitung && g.mapel_riil !== g.mapel_sk && (
              <Badge tone='tindakan'>Beda dengan SK</Badge>
            )}
          </div>
        )
    },
    {
      key: 'jp',
      header: 'JP riil',
      width: editable ? 120 : 70,
      align: 'right',
      cell: (g) =>
        editable && g.dihitung ? (
          <div className='flex items-center gap-1 self-start'>
            <JpInput
              key={g.jp_riil}
              guru={g}
              onSave={(jp) =>
                ubah.mutate({
                  guru: g,
                  mapel_riil: g.mapel_riil,
                  jp_riil: jp
                })
              }
            />
            <button
              type='button'
              aria-label={`Hapus ${g.nama} dari daftar`}
              onClick={() => setHapus(g)}
              className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
            >
              <Lu.Trash2 className='size-4' />
            </button>
          </div>
        ) : (
          <span className='self-start'>{g.dihitung && g.jp_riil ? g.jp_riil : '—'}</span>
        )
    }
  ];

  const kembali = data.status === 'dikembalikan';

  return (
    <>
      <PageTitle
        back={back ? { href: '/dashboard/anjab', label: 'Kembali ke Analisis Jabatan' } : undefined}
        title='Perbarui rombel & data guru'
        badge={<StatusBadge modul='anjab' status={data.status} />}
        description={`${data.sekolah.nama} · tahun ajaran ${data.tahun_ajaran} · isi sebelum ${tgl(data.tenggat)}. Sudin memakai data ini untuk menghitung kekurangan dan kelebihan guru.`}
      />
      {pemilih}
      {kembali && data.catatan_sudin && (
        <Callout tone='warning' title='Dikembalikan Sudin: perbaiki lalu kirim ulang'>
          {data.catatan_sudin}
        </Callout>
      )}
      {!periode.terkunci && (
        <Callout
          tone='neutral'
          icon={<Lu.Clock3 className='size-[18px]' />}
          title='Masa pembaruan belum dibuka'
        >
          Data bisa diubah setelah Sudin membuka masa pembaruan.
        </Callout>
      )}
      {periode.terkunci &&
        sisaHari(periode.tanggal_tutup) < 0 &&
        (data.status === 'draf' || kembali) && (
          <Callout tone='error' title='Masa pembaruan sudah ditutup'>
            Tenggat {tgl(periode.tanggal_tutup)} sudah lewat. Hubungi Sudin bila data perlu dikirim.
          </Callout>
        )}
      {data.status === 'dikirim' && (
        <Callout tone='info' title={`Kiriman ke-${data.kiriman_ke} sedang ditinjau Sudin`}>
          Dikirim {data.dikirim_at ? tgl(data.dikirim_at) : ''}. Data terkunci sampai Sudin
          menetapkan atau mengembalikan.
        </Callout>
      )}
      {data.status === 'ditetapkan' && (
        <Callout tone='success' title='Hasil Anjab sudah ditetapkan Sudin'>
          Ditetapkan {data.ditinjau_at ? tgl(data.ditinjau_at) : ''}. Data tidak bisa diubah lagi.
          {data.catatan_sudin && (
            <p className='mt-1 whitespace-pre-line'>Catatan Sudin: {data.catatan_sudin}</p>
          )}
        </Callout>
      )}
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Rombongan belajar</PanelTitle>
              <TrTable
                rows={tingkat}
                rowKey={(t) => String(t)}
                columns={[
                  {
                    key: 't',
                    header: 'Tingkat',
                    width: 'flex',
                    cell: (t) => kelas(t)
                  },
                  {
                    key: 'r',
                    header: 'Jumlah rombel',
                    width: 180,
                    cell: (t) =>
                      editable ? (
                        <NumCell
                          label={`Jumlah rombel ${kelas(t)}`}
                          value={rombel[t]?.rombel ?? ''}
                          max={200}
                          onChange={(v) => {
                            setRombel((f) => ({
                              ...f,
                              [t]: { ...f[t], rombel: v }
                            }));
                            setDirty(true);
                          }}
                        />
                      ) : (
                        rombel[t]?.rombel || '0'
                      )
                  },
                  {
                    key: 's',
                    header: 'Jumlah siswa',
                    width: 180,
                    cell: (t) =>
                      editable ? (
                        <NumCell
                          label={`Jumlah siswa ${kelas(t)}`}
                          value={rombel[t]?.siswa ?? ''}
                          max={20000}
                          onChange={(v) => {
                            setRombel((f) => ({
                              ...f,
                              [t]: { ...f[t], siswa: v }
                            }));
                            setDirty(true);
                          }}
                        />
                      ) : (
                        rombel[t]?.siswa || '0'
                      )
                  },
                  {
                    key: 'avg',
                    header: 'Rata-rata per rombel',
                    width: 160,
                    align: 'right',
                    cell: (t) => {
                      const r = Number(rombel[t]?.rombel) || 0;
                      const s = Number(rombel[t]?.siswa) || 0;
                      return r ? desimal(s / r) : '—';
                    }
                  }
                ]}
              />
              {!validRombel(rombel) && (
                <p className='text-st-ditolak-fg flex items-center gap-1.5 text-xs'>
                  <Lu.CircleAlert className='size-3.5' />
                  Isi bilangan bulat: rombel 0–200, siswa 0–20.000.
                </p>
              )}
            </Panel>

            {pilihan.length > 0 && (
              <Panel className='flex flex-col gap-4'>
                <PanelTitle>Kelompok belajar mapel pilihan</PanelTitle>
                <p className='text-ink-2 text-[13px]'>
                  Isi berapa kelompok belajar yang dibuka untuk tiap mapel pilihan. Kosongkan mapel
                  yang tidak dibuka.
                </p>
                <TrTable
                  rows={mapelPilihan}
                  rowKey={(m) => m}
                  columns={[
                    { key: 'm', header: 'Mata pelajaran', width: 'flex', cell: (m) => m },
                    ...tingkatPilihan.map((t): Column<string> => ({
                      key: String(t),
                      header: kelas(t),
                      width: 140,
                      cell: (m) => {
                        if (!pilihan.some((b) => b.mapel === m && b.tingkat === t)) return '—';
                        const k = kunciKelompok(m, t);
                        return editable ? (
                          <NumCell
                            label={`Kelompok belajar ${m} ${kelas(t)}`}
                            value={kelompok[k] ?? ''}
                            max={200}
                            onChange={(v) => {
                              setKelompok((f) => ({ ...f, [k]: v }));
                              setKelompokDirty(true);
                            }}
                          />
                        ) : (
                          kelompok[k] || '0'
                        );
                      }
                    }))
                  ]}
                />
                {!validKelompok(kelompok) && (
                  <p className='text-st-ditolak-fg flex items-center gap-1.5 text-xs'>
                    <Lu.CircleAlert className='size-3.5' />
                    Isi bilangan bulat 0–200.
                  </p>
                )}
              </Panel>
            )}

            <Panel className='flex flex-col gap-4'>
              <PanelTitle
                action={
                  editable ? (
                    <TrButton
                      variant='ghost'
                      icon={<Lu.Plus className='size-4' />}
                      onClick={() => setTambahOpen(true)}
                    >
                      Tambah guru
                    </TrButton>
                  ) : undefined
                }
              >
                Data guru
              </PanelTitle>
              <TrTable
                columns={guruColumns}
                rows={guru}
                rowKey={(g) => g.id}
                empty={
                  <EmptyState
                    icon={<Lu.Users className='size-5' />}
                    title='Belum ada guru di daftar'
                    description='Tambahkan guru yang terdaftar di sekolah Anda.'
                  />
                }
              />
              <TableFooter>
                Menampilkan {guru.length} dari {guru.length} guru.
              </TableFooter>
              {editable && (
                <div className='flex flex-wrap items-center gap-3 pt-2'>
                  <TableFooter>
                    {simpanRombel.isPending || simpanKelompok.isPending || ubah.isPending
                      ? 'Menyimpan draf…'
                      : savedAt
                        ? `Draf tersimpan otomatis ${jam(savedAt)}`
                        : 'Perubahan tersimpan otomatis'}
                  </TableFooter>
                  <div className='flex-1' />
                  <TrButton
                    size='lg'
                    className='font-medium'
                    icon={<Lu.Send className='size-4' />}
                    disabled={!validRombel(rombel) || !validKelompok(kelompok)}
                    onClick={() => setKirimOpen(true)}
                  >
                    {kembali ? 'Kirim ulang' : 'Kirim pembaruan'}
                  </TrButton>
                </div>
              )}
            </Panel>
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                {
                  label: 'Guru dihitung',
                  value: `${guru.length - pensiun} dari ${guru.length}${pensiun ? ` (${pensiun} pensiun)` : ''}`
                },
                {
                  label: 'Rombel',
                  value: `${totalRombel} rombel · ${totalSiswa} siswa`
                },
                {
                  label: 'Operator',
                  value: me?.role === 'operator_sekolah' ? me.name : '—'
                }
              ]}
            />
            <ProgressPanel steps={operatorSteps(data)} />
          </>
        }
      />

      {tambahOpen && (
        <TambahGuruDialog
          open={tambahOpen}
          onOpenChange={setTambahOpen}
          data={data}
          mapelOpsi={mapelOpsi}
          onDone={(d) => {
            setDetail(d);
            setSavedAt(new Date());
          }}
        />
      )}
      <ConfirmDialog
        open={!!hapus}
        onOpenChange={(o) => !o && setHapus(null)}
        title={`Hapus ${hapus?.nama ?? 'guru'} dari daftar?`}
        items={hapus ? [{ label: 'Mapel menurut SK', value: hapus.mapel_sk }] : undefined}
        consequence='Guru tidak ikut dihitung di Anjab sekolah ini. Data pendidiknya tetap tersimpan.'
        confirmLabel='Ya, hapus dari daftar'
        loadingText='Menghapus…'
        danger
        loading={hapusMut.isPending}
        onConfirm={() => hapus && hapusMut.mutate(hapus)}
      />
      <ConfirmDialog
        open={kirimOpen}
        onOpenChange={setKirimOpen}
        title={`Kirim pembaruan ${data.sekolah.nama}?`}
        items={[
          { label: 'Kiriman', value: `Kiriman ke-${data.kiriman_ke + 1}` },
          {
            label: 'Rombel',
            value: `${totalRombel} rombel · ${totalSiswa} siswa`
          },
          {
            label: 'Guru dihitung',
            value: `${guru.length - pensiun} dari ${guru.length}${hasil ? ` · kurang ${hasil.versi_riil.kurang}, lebih ${hasil.versi_riil.lebih}` : ''}`
          }
        ]}
        consequence='Data terkunci sampai Sudin meninjau. Sudin bisa mengembalikan bila ada yang perlu diperbaiki.'
        confirmLabel='Ya, kirim pembaruan'
        loadingText='Mengirim…'
        loading={kirim.isPending}
        onConfirm={() => kirim.mutate()}
      />
    </>
  );
}

function statusLabel(s: string) {
  return s === 'PPPK_PW' ? 'PPPK Paruh Waktu' : s;
}

function NumCell({
  value,
  onChange,
  label,
  max
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  max: number;
}) {
  return (
    <input
      type='number'
      inputMode='numeric'
      min={0}
      max={max}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className='border-control bg-surface text-ink focus:border-focus w-[110px] rounded-[8px] border px-3 py-2 text-[13px] outline-none'
    />
  );
}

function JpInput({ guru, onSave }: { guru: Guru; onSave: (jp: number) => void }) {
  const [v, setV] = React.useState(guru.jp_riil ? String(guru.jp_riil) : '');
  const commit = () => {
    const n = Number(v || 0);
    if (!Number.isInteger(n) || n < 0 || n > 60) {
      toast.error('JP riil harus 0–60');
      setV(guru.jp_riil ? String(guru.jp_riil) : '');
      return;
    }
    if (n !== guru.jp_riil) onSave(n);
  };
  return (
    <input
      type='number'
      inputMode='numeric'
      min={0}
      max={60}
      aria-label={`JP riil ${guru.nama}`}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className='border-control bg-surface text-ink focus:border-focus w-[64px] rounded-[8px] border px-2.5 py-1.5 text-right text-[13px] outline-none'
    />
  );
}

function operatorSteps(d: AnjabSekolah): ProgressStep[] {
  const pernahKembali = (d.riwayat ?? []).some((r) => r.ke_status === 'dikembalikan');
  const steps: ProgressStep[] = [{ label: 'Masa pembaruan dibuka', state: 'done' }];
  if (d.status === 'draf') {
    steps.push({
      label: 'Perbarui & kirim ke Sudin',
      note: 'Anda',
      state: 'current'
    });
    steps.push({ label: 'Ditinjau & ditetapkan Sudin', state: 'todo' });
    return steps;
  }
  steps.push({ label: 'Dikirim ke Sudin', state: 'done' });
  if (d.status === 'dikembalikan') {
    steps.push({ label: 'Dikembalikan dengan catatan', state: 'done' });
    steps.push({
      label: 'Perbaiki & kirim ulang',
      note: 'Anda',
      state: 'current'
    });
    steps.push({ label: 'Ditinjau & ditetapkan Sudin', state: 'todo' });
    return steps;
  }
  if (pernahKembali) {
    steps.push({ label: 'Dikembalikan dengan catatan', state: 'done' });
    steps.push({
      label: `Dikirim ulang (kiriman ke-${d.kiriman_ke})`,
      state: 'done'
    });
  }
  steps.push(
    d.status === 'ditetapkan'
      ? {
          label: 'Ditinjau & ditetapkan Sudin',
          state: 'done',
          note: d.ditinjau_at ? tgl(d.ditinjau_at) : undefined
        }
      : {
          label: 'Ditinjau & ditetapkan Sudin',
          note: 'Sudin',
          state: 'current'
        }
  );
  return steps;
}

function TambahGuruDialog({
  open,
  onOpenChange,
  data,
  mapelOpsi,
  onDone
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  data: AnjabSekolah;
  mapelOpsi: string[];
  onDone: (d: AnjabSekolah) => void;
}) {
  const [q, setQ] = React.useState('');
  const [debounced, setDebounced] = React.useState('');
  const [pilih, setPilih] = React.useState<string>('');
  const [mapelSk, setMapelSk] = React.useState('');
  const [mapelRiil, setMapelRiil] = React.useState('');
  const [jp, setJp] = React.useState('');
  const [errors, setErrors] = React.useState<{
    pilih?: string;
    sk?: string;
    jp?: string;
  }>({});

  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const res = useQuery({
    ...pendidikQuery(data.sekolah.id, debounced),
    enabled: open
  });
  const sudah = new Set((data.guru ?? []).map((g) => g.pendidik_id));
  const kandidat = (res.data?.data ?? []).filter((p) => !sudah.has(p.id));

  const save = useMutation({
    mutationFn: () =>
      tambahGuru(data.id, {
        pendidik_id: pilih,
        mapel_sk: mapelSk.trim(),
        mapel_riil: mapelRiil.trim() || undefined,
        jp_riil: jp ? Number(jp) : undefined
      }),
    onSuccess: (d) => {
      const p = kandidat.find((x) => x.id === pilih);
      onDone(d);
      onOpenChange(false);
      toast.success('Guru ditambahkan', {
        description: `${p?.nama ?? ''} · ${data.sekolah.nama}`
      });
    },
    onError: (e) => toast.error('Gagal menambah guru', { description: e.message })
  });

  const submit = () => {
    const e: typeof errors = {};
    if (!pilih) e.pilih = 'Pilih guru dari daftar.';
    if (!mapelSk.trim()) e.sk = 'Isi mapel menurut SK.';
    const n = Number(jp || 0);
    if (!Number.isInteger(n) || n < 0 || n > 60) e.jp = 'JP riil 0–60.';
    setErrors(e);
    if (!Object.keys(e).length) save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent
        showCloseButton={false}
        className='bg-surface flex max-h-[90vh] w-[560px] max-w-[calc(100%-2rem)] flex-col gap-5 overflow-y-auto rounded-[20px] p-7 ring-0 sm:max-w-[560px]'
      >
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          Tambah guru
        </DialogTitle>
        <Field
          label='Cari guru'
          required
          error={errors.pilih}
          hint='Hanya guru yang terdaftar di sekolah Anda.'
        >
          <div className='relative'>
            <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
            <TrInput
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder='Nama atau NIP'
              className='pl-10'
            />
          </div>
        </Field>
        <div className='border-line flex max-h-[220px] flex-col overflow-y-auto rounded-[12px] border'>
          {res.isLoading ? (
            <SkeletonRows columns={2} rows={3} />
          ) : res.error ? (
            <ErrorState message={res.error.message} onRetry={() => void res.refetch()} />
          ) : kandidat.length === 0 ? (
            <p className='text-ink-2 px-4 py-6 text-center text-[13px]'>
              {debounced ? 'Tidak ada guru yang cocok.' : 'Semua guru sekolah sudah ada di daftar.'}
            </p>
          ) : (
            kandidat.map((p) => (
              <button
                key={p.id}
                type='button'
                onClick={() => {
                  setPilih(p.id);
                  setErrors((e) => ({ ...e, pilih: undefined }));
                  if (!mapelSk && p.jabatan_dapodik) setMapelSk(p.jabatan_dapodik);
                }}
                className={cn(
                  'border-line flex cursor-pointer items-center gap-3 border-t px-4 py-2.5 text-left first:border-t-0',
                  pilih === p.id ? 'bg-selected' : 'hover:bg-sunken'
                )}
              >
                <PersonCell
                  name={p.nama}
                  sub={
                    p.nip
                      ? [nip(p.nip), p.golongan].filter(Boolean).join(' · ')
                      : `${statusLabel(p.status_kepegawaian)} · tanpa NIP`
                  }
                />
                <div className='flex-1' />
                {pilih === p.id && <Lu.Check className='text-action size-4' />}
              </button>
            ))
          )}
        </div>
        <datalist id='anjab-mapel'>
          {mapelOpsi.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </datalist>
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          <Field label='Mapel menurut SK' required error={errors.sk}>
            <TrInput
              list='anjab-mapel'
              value={mapelSk}
              maxLength={100}
              invalid={!!errors.sk}
              onChange={(e) => {
                setMapelSk(e.target.value);
                setErrors((x) => ({ ...x, sk: undefined }));
              }}
            />
          </Field>
          <Field label='Mapel riil' hint='Kosongkan bila sama dengan SK.'>
            <TrInput
              list='anjab-mapel'
              value={mapelRiil}
              maxLength={100}
              onChange={(e) => setMapelRiil(e.target.value)}
            />
          </Field>
          <Field label='JP riil' error={errors.jp}>
            <TrInput
              type='number'
              min={0}
              max={60}
              value={jp}
              invalid={!!errors.jp}
              onChange={(e) => setJp(e.target.value)}
            />
          </Field>
        </div>
        <div className='flex flex-wrap justify-end gap-3'>
          <TrButton
            variant='secondary'
            disabled={save.isPending}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </TrButton>
          <TrButton
            loading={save.isPending}
            loadingText='Menyimpan…'
            icon={<Lu.UserPlus className='size-4' />}
            onClick={submit}
          >
            Tambah guru
          </TrButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
