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
  PageTitle,
  Panel,
  ProgressPanel,
  Skeleton,
  TrButton
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import type { Me } from '@/features/auth/api/types';
import { CariGuru } from '@/features/pendidik/components/cari-guru';
import { nip as fmtNip } from '@/lib/format';
import { cn } from '@/lib/utils';
import { kpKeys, kpPengaturanQuery, kpPerkiraanQuery } from '../api/queries';
import { ajukanKP } from '../api/service';
import type { DokumenRingkas } from '../api/types';
import { BerkasUnggahRow, useSlotBerkas } from './berkas-unggah';
import { cekIsian, type Isian, IsianSyaratFields } from './isian-syarat';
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
  isian?: Isian;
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
  const persyaratan = useQuery(kpPengaturanQuery());
  const [isian, setIsian] = React.useState<Isian>({});
  const [nipInput, setNipInput] = React.useState('');
  const [pendidikId, setPendidikId] = React.useState(params.get('pendidik') ?? '');
  const [cariError, setCariError] = React.useState<string>();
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
    setIsian(d.isian ?? {});
    setSlots(Object.fromEntries(Object.entries(d.berkas).map(([k, v]) => [k, { dokumen: v }])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Isi NIP otomatis saat guru dipilih dari K1.
  React.useEffect(() => {
    const p = perkiraan.data?.pendidik;
    if (p?.nip && !nipInput) setNipInput(fmtNip(p.nip));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perkiraan.data]);

  const syarat = persyaratan.data?.persyaratan ?? [];
  const daftar = syarat.filter((s) => s.tipe === 'berkas');
  const wajib = daftar.filter((s) => s.wajib);
  const isianSyarat = syarat.filter((s) => s.tipe !== 'berkas');
  const galatIsian = cekIsian(isianSyarat, isian);
  const kurangIsian = Object.keys(galatIsian).length;
  const siap = wajib.filter((j) => slots[j.kode]?.dokumen && !slots[j.kode]?.gagal).length;
  const kosong = wajib.filter((j) => !slots[j.kode]?.dokumen && !slots[j.kode]?.gagal).length;
  const tidakValid = wajib.filter((j) => slots[j.kode]?.gagal).length;
  const sedangUnggah = daftar.some((j) => slots[j.kode]?.uploading);
  const pk = perkiraan.data;
  const adaKendala = (pk?.kendala.length ?? 0) > 0;
  const lengkap =
    wajib.length > 0 && siap === wajib.length && tidakValid === 0 && kurangIsian === 0;

  const ajukan = useMutation({
    mutationFn: () =>
      ajukanKP({
        pendidik_id: pendidikId,
        berkas: Object.fromEntries(
          daftar.flatMap((j) => {
            const id = slots[j.kode]?.dokumen?.id;
            return id ? [[j.kode, id]] : [];
          })
        ),
        // Draf lama bisa memuat isian yang sudah dihapus Sudin.
        isian: Object.fromEntries(isianSyarat.map((s) => [s.kode, (isian[s.kode] ?? '').trim()]))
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
      JSON.stringify({ pendidik_id: pendidikId, nip: nipInput, berkas, isian })
    );
    toast.success('Draf tersimpan', {
      description: `${pk?.pendidik.nama ?? ''} · ${siap} dari ${wajib.length} berkas wajib`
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
    if (kurangIsian > 0) parts.push(`periksa ${kurangIsian} isian`);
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
              <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Data guru</h2>
              <CariGuru
                dipilih={
                  pendidikId
                    ? { nip: nipInput || pk?.pendidik.nip, nama: pk?.pendidik.nama ?? '' }
                    : null
                }
                onPilih={(p) => {
                  setPendidikId(p?.id ?? '');
                  setNipInput(p?.nip ?? '');
                  setCariError(undefined);
                }}
                error={cariError}
                pesanKosong='Guru dengan NIP ini tidak ditemukan di sekolah Anda.'
              />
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
                  <p className='text-ink text-sm font-semibold'>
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
                  {siap} dari {wajib.length} berkas wajib siap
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
                    label={j.wajib ? j.label : `${j.label} (opsional)`}
                    keterangan={KETERANGAN_BERKAS[j.kode]}
                    slot={slots[j.kode]}
                    onFile={(f) => unggah(j.kode, f)}
                  />
                ))
              )}
              {isianSyarat.length > 0 && (
                <div className='pt-2'>
                  <IsianSyaratFields
                    syarat={isianSyarat}
                    isian={isian}
                    onChange={setIsian}
                    errors={submitted ? galatIsian : {}}
                  />
                </div>
              )}
              {submitted && (kosong > 0 || tidakValid > 0) && (
                <FieldError>Berkas wajib harus diunggah dalam format PDF.</FieldError>
              )}
              <div className='border-line mt-1 flex flex-wrap items-center gap-3 border-t pt-3'>
                <p className='text-ink-2 min-w-[200px] flex-1 text-[13px] leading-[1.4]'>
                  {pesanKaki}
                </p>
                <TrButton variant='ghost' className='text-sm' onClick={simpanDraf}>
                  Simpan draf
                </TrButton>
                <TrButton
                  variant={lengkap && pk && !adaKendala ? 'primary' : 'secondary'}
                  className={cn(
                    'text-sm',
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
