'use client';

// /dashboard/disiplin/[id]: pilih layar menurut peran & status kasus.

import { useMutation, useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { Crumb } from '@/components/teralur/app-shell';
import { Lu } from '@/components/icons';
import { statusDef } from '@/lib/status';
import {
  Callout,
  DetailLayout,
  ErrorState,
  Field,
  PageTitle,
  Panel,
  Skeleton,
  TrButton,
  TrInput
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { tgl, tglJam } from '@/lib/format';
import { disiplinDetailQuery } from '../api/queries';
import { bukaStatusDisiplin } from '../api/service';
import type { Disiplin } from '../api/types';
import { LABEL_BERKAS, peranDari, tingkatLabel } from '../constants';
import { KelengkapanScreen, StatusSekolahScreen } from './operator-screens';
import {
  BerkasItem,
  CardTitle,
  KasusHeader,
  LaporanSekolahCard,
  ProgresDisiplin,
  RingkasanPegawai,
  berkasJenis
} from './parts';
import { KeputusanScreen } from './pimpinan-screens';
import {
  Info,
  PemeriksaanScreen,
  RekomendasiScreen,
  TindakLanjutScreen,
  VerifikasiScreen
} from './staf-screens';

function KunciPinScreen({
  d,
  onUnlock
}: {
  d: Disiplin;
  onUnlock: (res: Disiplin, pin: string) => void;
}) {
  const [pin, setPin] = React.useState('');
  const [err, setErr] = React.useState<string>();

  const buka = useMutation({
    mutationFn: () => bukaStatusDisiplin(d.id, pin),
    onSuccess: (res) => {
      setErr(undefined);
      onUnlock(res, pin);
    },
    onError: (e) => {
      setErr(e instanceof ApiError ? e.message : 'Gagal memverifikasi PIN.');
    }
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) {
      setErr('Masukkan 6 digit angka PIN.');
      return;
    }
    setErr(undefined);
    buka.mutate();
  };

  return (
    <div className='flex w-full flex-col gap-5'>
      <PageTitle
        back={{ href: '/dashboard/disiplin', label: 'Kembali ke Sikap Disiplin' }}
        title={`Kasus ${d.nomor}`}
        description='Status dan detail kasus disamarkan untuk menjaga kerahasiaan.'
      />
      <Panel className='mx-auto flex w-full max-w-md flex-col gap-4 p-6'>
        <div className='flex items-center gap-3'>
          <div className='bg-selected text-action flex size-10 shrink-0 items-center justify-center rounded-full'>
            <Lu.Lock className='size-5' />
          </div>
          <div className='flex flex-col gap-0.5'>
            <h2 className='text-ink text-base font-semibold'>Masukkan PIN kasus</h2>
            <p className='text-ink-2 text-xs leading-[1.4]'>
              Masukkan PIN 6 digit yang diberikan saat pelaporan untuk melihat progres status.
            </p>
          </div>
        </div>
        <form onSubmit={submit} className='flex flex-col gap-4'>
          <Field label='PIN 6 digit' required error={err}>
            <TrInput
              type='password'
              inputMode='numeric'
              autoComplete='one-time-code'
              maxLength={6}
              value={pin}
              invalid={!!err}
              placeholder='••••••'
              className='text-center font-mono text-lg tracking-[0.35em]'
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (err) setErr(undefined);
              }}
            />
          </Field>
          <TrButton
            type='submit'
            loading={buka.isPending}
            loadingText='Memverifikasi…'
            icon={<Lu.LockOpen className='size-4' />}
          >
            Buka status
          </TrButton>
        </form>
        <p className='text-ink-2 border-line border-t pt-3 text-xs leading-[1.5]'>
          Berkas kasus tetap hanya dapat diakses oleh Sudin. Lupa PIN? Hubungi Staf Sudin untuk
          reset PIN.
        </p>
      </Panel>
    </div>
  );
}

export function KasusDetailView({ id }: { id: string }) {
  const { data: me } = useMe();
  const q = useQuery({ ...disiplinDetailQuery(id), enabled: !!me });
  const peran = peranDari(me?.role);
  const [unlocked, setUnlocked] = React.useState<Disiplin | null>(null);
  const pin = React.useRef('');
  const d = peran === 'operator' && unlocked ? unlocked : q.data;

  // Jawaban server sesudah aksi operator selalu terkunci; buka lagi dengan PIN yang tadi dimasukkan.
  const segarkan = () =>
    bukaStatusDisiplin(id, pin.current)
      .then(setUnlocked)
      .catch(() => setUnlocked(null));

  const crumb =
    peran === 'pimpinan' && d?.status === 'menunggu_keputusan'
      ? `Keputusan menunggu / ${d.nomor}`
      : `Sikap Disiplin${d ? ` / ${d.nomor}` : ''}`;

  return (
    <>
      <Crumb trail={crumb} />
      {q.isError ? (
        <Panel>
          <ErrorState
            title={
              q.error instanceof ApiError && q.error.status === 404
                ? 'Kasus tidak ditemukan'
                : undefined
            }
            message={
              q.error instanceof ApiError && q.error.status === 404
                ? 'Kasus ini tidak ada atau di luar wilayah akses Anda.'
                : undefined
            }
            onRetry={() => void q.refetch()}
          />
        </Panel>
      ) : !d ? (
        <div className='flex flex-col gap-5'>
          <Skeleton className='h-8 w-[320px]' />
          <Skeleton className='h-3 w-[200px]' />
          <Panel className='flex h-[320px] flex-col gap-3'>
            <Skeleton className='h-3 w-[240px]' />
            <Skeleton className='h-3 w-[420px]' />
          </Panel>
        </div>
      ) : peran === 'operator' && d.terkunci && !unlocked ? (
        <KunciPinScreen
          d={d}
          onUnlock={(res, p) => {
            pin.current = p;
            setUnlocked(res);
          }}
        />
      ) : (
        <div className='flex w-full flex-col gap-4'>
          {peran === 'operator' && unlocked && (
            <div className='bg-selected/60 border-line flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-4 py-2.5'>
              <span className='text-ink flex items-center gap-2 text-xs font-medium'>
                <Lu.LockOpen className='text-action size-4' />
                Status terbuka sementara. Akan terkunci kembali saat halaman dimuat ulang.
              </span>
              <TrButton
                variant='secondary'
                size='sm'
                icon={<Lu.Lock className='size-3.5' />}
                onClick={() => setUnlocked(null)}
              >
                Kunci kembali
              </TrButton>
            </div>
          )}
          <Layar d={d} peran={peran} pantau={me?.role === 'admin'} onUpdate={segarkan} />
        </div>
      )}
    </>
  );
}

function Layar({
  d,
  peran,
  pantau,
  onUpdate
}: {
  d: Disiplin;
  peran: ReturnType<typeof peranDari>;
  /** Admin hanya memantau: aksi staf ditolak server. */
  pantau?: boolean;
  onUpdate?: (res: Disiplin) => void;
}) {
  const [tahap, setTahap] = React.useState<'periksa' | 'rekomendasi' | null>(null);

  if (peran === 'operator') {
    if (d.status === 'perlu_kelengkapan') return <KelengkapanScreen d={d} onUpdate={onUpdate} />;
    return <StatusSekolahScreen d={d} onUpdate={onUpdate} />;
  }
  if (peran === 'pimpinan') {
    if (d.status === 'menunggu_keputusan' && d.rekomendasi) return <KeputusanScreen d={d} />;
    return <RingkasKasus d={d} peran={peran} />;
  }
  if (pantau) return <RingkasKasus d={d} peran={peran} />;
  switch (d.status) {
    case 'registrasi':
      return <VerifikasiScreen d={d} />;
    case 'pemeriksaan': {
      const siap =
        berkasJenis(d, 'bap').length > 0 &&
        berkasJenis(d, 'tanggapan_pegawai').length > 0 &&
        !!d.pemeriksaan?.ringkasan_pemeriksaan;
      const view = tahap ?? (siap ? 'rekomendasi' : 'periksa');
      return view === 'rekomendasi' && siap ? (
        <RekomendasiScreen key={d.updated_at} d={d} onKembali={() => setTahap('periksa')} />
      ) : (
        <PemeriksaanScreen key={d.updated_at} d={d} onRekomendasi={() => setTahap('rekomendasi')} />
      );
    }
    case 'sanksi_ditetapkan':
    case 'tindak_lanjut':
    case 'selesai':
      if (d.hukuman) return <TindakLanjutScreen key={d.updated_at} d={d} />;
      return <RingkasKasus d={d} peran={peran} />;
    default:
      return <RingkasKasus d={d} peran={peran} />;
  }
}

/** Tampilan baca saja untuk tahap yang bukan giliran pembaca. */
function RingkasKasus({ d, peran }: { d: Disiplin; peran: ReturnType<typeof peranDari> }) {
  const r = d.rekomendasi;
  const kp = d.keputusan_pimpinan;
  const h = d.hukuman;
  const info: Record<
    string,
    { tone: 'info' | 'warning' | 'neutral' | 'error' | 'success'; title: string; body?: string }
  > = {
    registrasi: { tone: 'info', title: 'Menunggu verifikasi awal Sudin' },
    perlu_kelengkapan: {
      tone: 'warning',
      title: `Menunggu kelengkapan sekolah sampai ${tgl(d.verifikasi?.batas_kelengkapan ?? d.tenggat)}`,
      body: d.verifikasi?.catatan
    },
    pemeriksaan: { tone: 'info', title: 'Dalam pemeriksaan admin Sudin' },
    menunggu_keputusan: {
      tone: 'neutral',
      title: 'Menunggu keputusan pimpinan',
      body: d.tenggat ? `Tenggat ${tgl(d.tenggat)}.` : undefined
    },
    sanksi_ditetapkan: {
      tone: 'neutral',
      title: 'Sanksi ditetapkan, menunggu pencatatan keputusan final'
    },
    tindak_lanjut: { tone: 'neutral', title: 'Tindak lanjut berjalan' },
    selesai: { tone: 'success', title: 'Kasus selesai' },
    tidak_dilanjutkan: { tone: 'error', title: 'Tidak dilanjutkan', body: d.verifikasi?.catatan }
  };
  const i = info[d.status];
  const internal = berkasJenis(
    d,
    'bap',
    'tanggapan_pegawai',
    'bukti_tambahan',
    'salinan_keputusan',
    'bukti_penyampaian',
    'laporan_pelaksanaan'
  );

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader
        d={d}
        title='Detail kasus'
        back={
          peran === 'pimpinan'
            ? { href: '/dashboard/disiplin', label: 'Kembali ke Sikap Disiplin' }
            : { href: '/dashboard/disiplin', label: 'Kembali ke rekap kasus' }
        }
      />
      <DetailLayout
        main={
          <>
            {i && (
              <Callout tone={i.tone} title={i.title}>
                {i.body}
              </Callout>
            )}
            {h && (
              <Panel className='flex flex-col gap-4'>
                <CardTitle>Keputusan hukuman</CardTitle>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <Info
                    label='Tingkat · jenis hukuman'
                    value={`${tingkatLabel(h.tingkat)} · ${h.jenis_hukuman_label}`}
                  />
                  <Info
                    label='Nomor keputusan'
                    value={
                      h.nomor_keputusan
                        ? `${h.nomor_keputusan} · ${tgl(h.tanggal_keputusan)}`
                        : 'Belum dicatat'
                    }
                  />
                  {h.masa_mulai && (
                    <Info
                      label='Masa hukuman'
                      value={`${tgl(h.masa_mulai)} – ${tgl(h.masa_selesai)}`}
                    />
                  )}
                  {kp && <Info label='Catatan pimpinan' value={kp.catatan || '—'} />}
                </div>
              </Panel>
            )}
            {r && (
              <Panel className='flex flex-col gap-4'>
                <CardTitle
                  action={
                    <span className='text-ink-2 text-xs'>
                      Diajukan {r.oleh?.nama} · {tgl(r.at)}
                    </span>
                  }
                >
                  Rekomendasi admin Sudin
                </CardTitle>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <Info label='Tingkat hukuman' value={tingkatLabel(r.tingkat)} />
                  <Info label='Jenis hukuman' value={r.jenis_hukuman_label} />
                  <Info label='Dugaan terbukti' value={r.dugaan_terbukti} />
                  <Info label='Dasar' value={r.dasar_hukum} />
                </div>
                <div className='bg-sunken flex flex-col gap-1 rounded-[12px] p-3'>
                  <p className='text-ink-2 text-xs'>Justifikasi</p>
                  <p className='text-ink text-[13px] leading-[1.6] whitespace-pre-line'>
                    {r.justifikasi}
                  </p>
                </div>
              </Panel>
            )}
            {d.pemeriksaan && (
              <Panel className='flex flex-col gap-4'>
                <CardTitle>Pemeriksaan</CardTitle>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <Info label='Surat panggilan' value={d.pemeriksaan.nomor_surat_panggilan} />
                  <Info label='Waktu pemeriksaan' value={tglJam(d.pemeriksaan.waktu_pemeriksaan)} />
                </div>
                {d.pemeriksaan.ringkasan_pemeriksaan && (
                  <p className='text-ink text-[13px] leading-[1.6] whitespace-pre-line'>
                    {d.pemeriksaan.ringkasan_pemeriksaan}
                  </p>
                )}
              </Panel>
            )}
            {internal.length > 0 && (
              <Panel className='flex flex-col gap-3'>
                <CardTitle>Dokumen kasus</CardTitle>
                {internal.map((b) => (
                  <BerkasItem
                    key={b.id}
                    berkas={b}
                    title={LABEL_BERKAS[b.jenis] ?? b.nama_asli}
                    meta={`${b.nama_asli} · ${tgl(b.created_at)}`}
                  />
                ))}
              </Panel>
            )}
            <LaporanSekolahCard d={d} />
            {d.riwayat && d.riwayat.length > 0 && (
              <Panel className='flex flex-col gap-3'>
                <CardTitle>Riwayat status</CardTitle>
                <ol className='flex flex-col gap-3'>
                  {d.riwayat.map((x, j) => (
                    <li key={j} className='flex gap-4 text-[13px] leading-[1.4]'>
                      <span className='text-ink-2 w-[130px] shrink-0'>{tglJam(x.created_at)}</span>
                      <span className='flex flex-col gap-0.5'>
                        <span className='text-ink font-medium'>
                          {statusDef('disiplin', x.ke_status).label}
                          {x.oleh_nama ? ` · ${x.oleh_nama}` : ''}
                        </span>
                        {x.catatan && (
                          <span className='text-ink-2 whitespace-pre-line'>{x.catatan}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              </Panel>
            )}
          </>
        }
        aside={
          <>
            <RingkasanPegawai
              d={d}
              extra={
                d.riwayat_hukuman
                  ? [
                      {
                        label: 'Riwayat hukuman',
                        value: d.riwayat_hukuman.length
                          ? d.riwayat_hukuman
                              .map((x) => `${x.nomor} · ${tingkatLabel(x.tingkat)}`)
                              .join(', ')
                          : 'Tidak ada'
                      }
                    ]
                  : []
              }
            />
            <ProgresDisiplin d={d} peran={peran} />
          </>
        }
      />
    </div>
  );
}
