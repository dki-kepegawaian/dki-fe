'use client';

// K2 Buat Pengajuan & Unggah Berkas (operator sekolah).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Badge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  EmptyState,
  ErrorState,
  FieldError,
  FieldLabel,
  PageTitle,
  Panel,
  ProgressPanel,
  Skeleton,
  TrButton,
  controlCls
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import type { Me } from '@/features/auth/api/types';
import { nip as fmtNip } from '@/lib/format';
import { cn } from '@/lib/utils';
import { kpKeys, kpPerkiraanQuery, kpPersyaratanQuery } from '../api/queries';
import { ajukanKP, cariPendidik } from '../api/service';
import type { DokumenRingkas } from '../api/types';
import { BerkasUnggahRow, useSlotBerkas } from './berkas-unggah';
import {
  golPanah,
  KETERANGAN_BERKAS,
  KP_BASE,
  labelPeriode,
  langkahKP,
  periodeSekarang
} from './shared';

// Komputer sekolah dipakai bersama: draf disimpan per akun.
const DRAF_LAMA = 'teralur.kp.draf';
const drafKey = (akunId: string) => `${DRAF_LAMA}.${akunId}`;

interface Draf {
  pendidik_id: string;
  nip: string;
  berkas: Record<string, DokumenRingkas>;
}

function bacaDraf(akunId: string): Draf | null {
  try {
    // Draf versi lama tidak menyimpan pemiliknya.
    localStorage.removeItem(DRAF_LAMA);
    const raw = localStorage.getItem(drafKey(akunId));
    return raw ? (JSON.parse(raw) as Draf) : null;
  } catch {
    return null;
  }
}

export function AjukanKP() {
  const { data: me } = useMe();
  if (!me) return null;
  if (me.role !== 'operator_sekolah')
    return (
      <Panel className='w-full'>
        <EmptyState
          icon={<Lu.Lock className='size-5' />}
          title='Tidak punya akses'
          description='Pengajuan kenaikan pangkat diisi oleh Operator Sekolah.'
        />
      </Panel>
    );
  return <FormAjukan key={me.id} me={me} />;
}

function FormAjukan({ me }: { me: Me }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const persyaratan = useQuery(kpPersyaratanQuery());
  const [nipInput, setNipInput] = React.useState('');
  const [pendidikId, setPendidikId] = React.useState(params.get('pendidik') ?? '');
  const [cariError, setCariError] = React.useState<string>();
  const [mencari, setMencari] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const { slots, setSlots, unggah } = useSlotBerkas();
  const perkiraan = useQuery(kpPerkiraanQuery(pendidikId));

  // Pulihkan draf (Simpan draf) sekali saat halaman dibuka.
  React.useEffect(() => {
    const d = bacaDraf(me.id);
    if (!d) return;
    const dariUrl = params.get('pendidik');
    if (dariUrl && dariUrl !== d.pendidik_id) return;
    setPendidikId(d.pendidik_id);
    setNipInput(d.nip);
    setSlots(Object.fromEntries(Object.entries(d.berkas).map(([k, v]) => [k, { dokumen: v }])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Isi NIP otomatis saat guru dipilih dari K1.
  React.useEffect(() => {
    const p = perkiraan.data?.pendidik;
    if (p?.nip && !nipInput) setNipInput(fmtNip(p.nip));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perkiraan.data]);

  async function cari() {
    const q = nipInput.replace(/\s/g, '');
    setCariError(undefined);
    if (!/^\d{18}$/.test(q)) return setCariError('NIP harus 18 digit angka.');
    setMencari(true);
    try {
      const res = await cariPendidik(q);
      const p = res.data.find((x) => (x.nip ?? '').replace(/\s/g, '') === q);
      if (!p) {
        setPendidikId('');
        setCariError('Guru dengan NIP ini tidak ditemukan di sekolah Anda.');
      } else setPendidikId(p.id);
    } catch (e) {
      setCariError((e as Error).message);
    } finally {
      setMencari(false);
    }
  }

  const daftar = persyaratan.data ?? [];
  const siap = daftar.filter((j) => slots[j.kode]?.dokumen && !slots[j.kode]?.gagal).length;
  const kosong = daftar.filter((j) => !slots[j.kode]?.dokumen && !slots[j.kode]?.gagal).length;
  const tidakValid = daftar.filter((j) => slots[j.kode]?.gagal).length;
  const sedangUnggah = daftar.some((j) => slots[j.kode]?.uploading);
  const pk = perkiraan.data;
  const adaKendala = (pk?.kendala.length ?? 0) > 0;
  const lengkap = daftar.length > 0 && siap === daftar.length;

  const ajukan = useMutation({
    mutationFn: () =>
      ajukanKP({
        pendidik_id: pendidikId,
        berkas: Object.fromEntries(daftar.map((j) => [j.kode, slots[j.kode]?.dokumen?.id ?? '']))
      }),
    onSuccess: (res) => {
      localStorage.removeItem(drafKey(me.id));
      qc.invalidateQueries({ queryKey: kpKeys.all });
      toast.success('Pengajuan kenaikan pangkat terkirim', {
        description: `${res.nomor} · ${res.pendidik?.nama ?? ''}`
      });
      router.push(`${KP_BASE}/${res.id}`);
    },
    onError: (e) => toast.error('Gagal mengajukan', { description: e.message })
  });

  function simpanDraf() {
    if (!pendidikId) {
      setCariError('Cari data guru terlebih dahulu.');
      return;
    }
    const berkas: Record<string, DokumenRingkas> = {};
    for (const [k, v] of Object.entries(slots)) if (v.dokumen && !v.gagal) berkas[k] = v.dokumen;
    localStorage.setItem(
      drafKey(me.id),
      JSON.stringify({ pendidik_id: pendidikId, nip: nipInput, berkas })
    );
    toast.success('Draf tersimpan', {
      description: `${pk?.pendidik.nama ?? ''} · ${siap} dari ${daftar.length} berkas`
    });
  }

  function kirim() {
    setSubmitted(true);
    if (!pendidikId) return setCariError('Cari data guru terlebih dahulu.');
    if (!lengkap || adaKendala) return;
    ajukan.mutate();
  }

  const pesanKaki = (() => {
    const parts: string[] = [];
    if (kosong > 0) parts.push(`lengkapi ${kosong} berkas kosong`);
    if (tidakValid > 0) parts.push(`ganti ${tidakValid} berkas tidak valid`);
    if (parts.length === 0) return 'Semua berkas siap. Periksa lagi sebelum mengajukan.';
    const s = parts.join(' dan ');
    return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
  })();

  return (
    <>
      <PageTitle
        back={{ href: KP_BASE, label: 'Kembali ke kenaikan pangkat' }}
        title='Buat pengajuan kenaikan pangkat'
        badge={<Badge tone='draf'>Draf</Badge>}
        description={`Periode ${labelPeriode(pk?.periode ?? periodeSekarang().periode)} · ${me.sekolah_nama ?? ''}`}
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <h2 className='text-ink text-base leading-[1.4] font-semibold'>Data guru</h2>
              <div className='flex flex-col gap-1.5'>
                <FieldLabel htmlFor='nip' required>
                  NIP guru
                </FieldLabel>
                <div className='flex gap-3'>
                  <div className='relative flex-1'>
                    <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
                    <input
                      id='nip'
                      inputMode='numeric'
                      value={nipInput}
                      onChange={(e) => setNipInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && cari()}
                      placeholder='18 digit NIP'
                      className={cn(controlCls(!!cariError), 'pl-10')}
                    />
                  </div>
                  <TrButton
                    variant='secondary'
                    className='rounded-[12px] px-4 text-[15px]'
                    icon={<Lu.Search className='size-4' />}
                    loading={mencari}
                    loadingText='Mencari…'
                    onClick={cari}
                  >
                    Cari data
                  </TrButton>
                </div>
                <FieldError>{cariError}</FieldError>
              </div>
              {pendidikId && perkiraan.isLoading && (
                <Skeleton className='h-[88px] w-full rounded-[12px]' />
              )}
              {perkiraan.isError && (
                <Callout tone='error' title='Data guru tidak bisa diambil'>
                  {perkiraan.error.message}
                </Callout>
              )}
              {pk && (
                <div className='bg-sunken flex flex-col gap-1.5 rounded-[12px] px-[18px] py-4 leading-[1.4]'>
                  <p className='text-st-selesai-fg flex items-center gap-1.5 text-[13px] font-medium'>
                    <Lu.CircleCheck className='size-4' />
                    Data ditemukan · diisi otomatis
                  </p>
                  <p className='text-ink text-[15px] font-semibold'>
                    {pk.pendidik.nama}
                    {pk.pendidik.jabatan ? ` · ${pk.pendidik.jabatan}` : ''}
                  </p>
                  <p className='text-ink-2 text-[13px]'>
                    {golPanah(pk.golongan_lama, pk.golongan_baru)}
                    {pk.pangkat_baru ? ` (${pk.pangkat_baru})` : ''}
                    {pk.masa_kerja_golongan
                      ? ` · masa kerja golongan ${pk.masa_kerja_golongan.tahun} tahun ${pk.masa_kerja_golongan.bulan} bulan`
                      : ' · TMT golongan belum diisi di data guru'}
                  </p>
                </div>
              )}
              {pk && adaKendala && (
                <Callout tone='warning' title='Pengajuan belum bisa dibuat'>
                  <ul className='list-disc pl-4'>
                    {pk.kendala.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                </Callout>
              )}
            </Panel>

            <Panel className='flex flex-col gap-3'>
              <div className='flex items-center gap-2 pb-1'>
                <h2 className='text-ink flex-1 text-base leading-[1.4] font-semibold'>
                  Berkas persyaratan
                </h2>
                <span className='text-ink-2 text-[13px]'>
                  {siap} dari {daftar.length || 6} siap
                </span>
              </div>
              {persyaratan.isLoading ? (
                <Skeleton className='h-[300px] w-full rounded-[12px]' />
              ) : persyaratan.isError ? (
                <ErrorState
                  message={persyaratan.error.message}
                  onRetry={() => persyaratan.refetch()}
                />
              ) : (
                daftar.map((j) => (
                  <BerkasUnggahRow
                    key={j.kode}
                    label={j.label}
                    keterangan={KETERANGAN_BERKAS[j.kode]}
                    slot={slots[j.kode]}
                    onFile={(f) => unggah(j.kode, f)}
                  />
                ))
              )}
              {submitted && !lengkap && (
                <FieldError>Semua berkas wajib diunggah dalam format PDF.</FieldError>
              )}
              <div className='border-line mt-1 flex flex-wrap items-center gap-3 border-t pt-3'>
                <p className='text-ink-2 min-w-[200px] flex-1 text-[13px] leading-[1.4]'>
                  {pesanKaki}
                </p>
                <TrButton variant='ghost' className='text-[15px]' onClick={simpanDraf}>
                  Simpan draf
                </TrButton>
                <TrButton
                  variant={lengkap && pk && !adaKendala ? 'primary' : 'secondary'}
                  className={cn(
                    'text-[15px]',
                    !(lengkap && pk && !adaKendala) && 'bg-sunken text-ink-2 border-transparent'
                  )}
                  icon={<Lu.Send className='size-4' />}
                  disabled={sedangUnggah || adaKendala}
                  loading={ajukan.isPending}
                  loadingText='Mengirim…'
                  onClick={kirim}
                >
                  Ajukan
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={<ProgressPanel steps={langkahKP('draf', 'operator')} />}
      />
    </>
  );
}
