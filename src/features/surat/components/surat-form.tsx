'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  DetailLayout,
  Field,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  SummaryPanel,
  TrButton,
  TrInput,
  TrTextarea
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { nip as fmtNip } from '@/lib/format';
import { jenisSuratQuery, suratKeys } from '../api/queries';
import { buatSurat, cariGuru, ubahSurat } from '../api/service';
import type { PendidikCari, Surat, SuratJenis } from '../api/types';
import { JenisGrid } from './surat-home';
import { SuratArsipTabs, jabatanLengkap, kopDari, pangkatGol, progresSurat } from './shared';

const dua = (n: number) => String(n).padStart(2, '0');
const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
};

type Guru = Pick<
  PendidikCari,
  'id' | 'nama' | 'nip' | 'pangkat' | 'golongan' | 'jabatan' | 'jabatan_dapodik'
> & { sekolah?: string };

/** /dashboard/surat/baru — tanpa ?jenis tampilkan pilihan jenis (S1), dengan ?jenis isi data (S2). */
export function SuratBaruView() {
  const sp = useSearchParams();
  const jenis = sp.get('jenis') as SuratJenis | null;
  const jenisQ = useQuery(jenisSuratQuery());
  const label = jenisQ.data?.find((j) => j.kode === jenis)?.label;

  if (!jenis)
    return (
      <TrPage crumb='Surat & Arsip / Generator surat'>
        <SuratArsipTabs />
        <PageTitle
          title='Pilih jenis surat'
          description='Data guru diisi otomatis dari data induk.'
        />
        <JenisGrid />
      </TrPage>
    );

  return (
    <TrPage crumb={`Surat & Arsip / Generator surat${label ? ` / ${label}` : ''}`}>
      <SuratForm jenis={jenis} jenisLabel={label ?? ''} nipAwal={sp.get('nip') ?? ''} />
    </TrPage>
  );
}

/** S2 Isi Data Surat: draf baru (tanpa `surat`) atau ubah draf. */
export function SuratForm({
  jenis,
  jenisLabel,
  surat,
  nipAwal = ''
}: {
  jenis: SuratJenis;
  jenisLabel: string;
  surat?: Surat;
  nipAwal?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me } = useMe();

  const [nipInput, setNipInput] = React.useState(
    surat?.pendidik ? fmtNip(surat.pendidik.nip) || surat.pendidik.nama : nipAwal
  );
  const [guru, setGuru] = React.useState<Guru | null>(
    surat?.pendidik ? { ...surat.pendidik, sekolah: surat.sekolah?.nama } : null
  );
  const [hasil, setHasil] = React.useState<PendidikCari[]>([]);
  const [perihal, setPerihal] = React.useState(surat?.perihal ?? '');
  const [tanggal, setTanggal] = React.useState(surat?.tanggal_surat ?? hariIni());
  const [nomor, setNomor] = React.useState(surat?.nomor ?? '');
  const [keterangan, setKeterangan] = React.useState(surat?.keterangan ?? '');
  const [err, setErr] = React.useState<Record<string, string>>({});

  const pilih = (p: PendidikCari) => {
    setGuru({ ...p, sekolah: p.sekolah?.nama });
    setNipInput(fmtNip(p.nip) || p.nama);
    setHasil([]);
    setErr((e) => ({ ...e, nip: '' }));
  };

  const cari = useMutation({
    mutationFn: async (v: string) => {
      const angka = /^[\d\s]+$/.test(v);
      const q = angka ? v.replace(/\s/g, '') : v.trim();
      return { q, angka, guru: await cariGuru(q) };
    },
    // Hanya NIP lengkap yang langsung memilih guru; selain itu dipilih dari daftar.
    onSuccess: ({ q, angka, guru: g }) => {
      const persis = angka && g.find((p) => p.nip === q);
      if (persis) return pilih(persis);
      setGuru(null);
      setHasil(g);
      let pesan = '';
      if (angka && q.length !== 18)
        pesan = g.length
          ? 'NIP harus 18 digit. Lengkapi NIP atau pilih guru dari daftar.'
          : 'NIP harus 18 digit. Periksa lagi NIP-nya.';
      else if (!g.length) pesan = `${angka ? 'NIP' : 'Nama guru'} tidak ditemukan di wilayah Anda.`;
      setErr((e) => ({ ...e, nip: pesan }));
    },
    onError: (e) => toast.error('Gagal mencari data guru', { description: e.message })
  });

  // NIP dari tautan "Buat surat tunjangan" (arsip guru): cari otomatis sekali.
  const autoCari = React.useRef(false);
  React.useEffect(() => {
    if (!surat && nipAwal && !autoCari.current) {
      autoCari.current = true;
      cari.mutate(nipAwal);
    }
  }, [surat, nipAwal, cari]);

  const simpan = useMutation({
    mutationFn: async (_lanjut: 'draf' | 'pratinjau') => {
      const body = {
        perihal: perihal.trim(),
        tanggal_surat: tanggal,
        nomor: nomor.trim(),
        keterangan
      };
      if (surat) return ubahSurat(surat.id, body);
      return buatSurat({ ...body, jenis, pendidik_id: guru!.id });
    },
    onSuccess: (s, lanjut) => {
      qc.invalidateQueries({ queryKey: suratKeys.all });
      qc.setQueryData(suratKeys.detail(s.id), s);
      if (lanjut === 'draf') {
        toast.success('Draf surat tersimpan', {
          description: `${s.nomor} · ${s.pendidik?.nama ?? ''}`
        });
        if (!surat) router.replace(`/dashboard/surat/${s.id}?langkah=isi`);
        else setNomor(s.nomor);
      } else {
        router.push(`/dashboard/surat/${s.id}`);
      }
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) setErr((x) => ({ ...x, nomor: e.message }));
      toast.error('Surat belum tersimpan', { description: e.message });
    }
  });

  const submit = (lanjut: 'draf' | 'pratinjau') => {
    const e: Record<string, string> = {};
    if (!guru) e.nip = 'Cari dan pilih guru dengan NIP atau nama terlebih dahulu.';
    if (!perihal.trim()) e.perihal = 'Perihal wajib diisi.';
    if (!tanggal) e.tanggal = 'Tanggal surat wajib diisi.';
    setErr(e);
    if (Object.keys(e).length === 0) simpan.mutate(lanjut);
  };

  const kop = surat?.kop || kopDari(me?.sudin_nama);
  const pending = simpan.isPending ? simpan.variables : undefined;

  return (
    <>
      <PageTitle
        back={{
          href: surat ? `/dashboard/surat/${surat.id}` : '/dashboard/surat',
          label: surat ? 'Kembali ke pratinjau' : 'Kembali ke jenis surat'
        }}
        title={jenisLabel || surat?.jenis_label || 'Surat'}
        badge={<StatusBadge modul='surat' status='draf' />}
        description='Cari guru dengan NIP atau nama, lalu pratinjau surat.'
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Data guru</PanelTitle>
              <Field label='NIP guru' required error={err.nip}>
                <form
                  className='flex w-full gap-3'
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (nipInput.trim()) cari.mutate(nipInput);
                  }}
                >
                  <div className='relative flex-1'>
                    <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
                    <TrInput
                      value={nipInput}
                      onChange={(e) => {
                        setNipInput(e.target.value);
                        setGuru(null);
                        setHasil([]);
                        setErr((x) => ({ ...x, nip: '' }));
                      }}
                      placeholder='Ketik NIP atau nama guru'
                      disabled={!!surat}
                      invalid={!!err.nip}
                      className='pl-10'
                    />
                  </div>
                  {!surat && (
                    <TrButton
                      type='submit'
                      variant='secondary'
                      icon={<Lu.Search className='size-4' />}
                      loading={cari.isPending}
                      loadingText='Mencari…'
                      disabled={!nipInput.trim()}
                    >
                      Cari data
                    </TrButton>
                  )}
                </form>
              </Field>
              {hasil.length > 0 && (
                <ul
                  aria-label='Hasil pencarian guru'
                  className='border-line flex flex-col overflow-hidden rounded-[12px] border'
                >
                  {hasil.map((p) => (
                    <li key={p.id} className='border-line border-t first:border-t-0'>
                      <button
                        type='button'
                        onClick={() => pilih(p)}
                        className='hover:bg-sunken flex w-full cursor-pointer flex-col items-start gap-0.5 px-4 py-2.5 text-left'
                      >
                        <span className='text-ink text-sm font-medium'>{p.nama}</span>
                        <span className='text-ink-2 text-xs'>
                          {[
                            fmtNip(p.nip) || (p.nikki ? `NIKKI ${p.nikki}` : 'Tanpa NIP'),
                            p.sekolah?.nama
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {guru && (
                <div className='bg-sunken flex flex-col gap-1 rounded-[12px] px-[18px] py-4 leading-[1.4]'>
                  <p className='text-st-selesai-fg flex items-center gap-2 text-[13px] font-medium'>
                    <Lu.CircleCheck className='size-4' />
                    Data ditemukan · diisi otomatis
                  </p>
                  <p className='text-ink text-sm font-semibold'>
                    {[guru.nama, pangkatGol(guru)].filter(Boolean).join(' · ')}
                  </p>
                  <p className='text-ink-2 text-[13px]'>
                    {[jabatanLengkap(guru), guru.sekolah].filter(Boolean).join(' · ')}
                  </p>
                </div>
              )}
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Isian surat</PanelTitle>
              <Field label='Perihal' required error={err.perihal}>
                <TrInput
                  value={perihal}
                  onChange={(e) => setPerihal(e.target.value)}
                  maxLength={300}
                  invalid={!!err.perihal}
                />
              </Field>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <Field label='Tanggal surat' required error={err.tanggal}>
                  <TrInput
                    type='date'
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    invalid={!!err.tanggal}
                  />
                </Field>
                <Field label='Nomor surat' error={err.nomor} hint='Nomor dicek unik saat disimpan.'>
                  <TrInput
                    value={nomor}
                    onChange={(e) => {
                      setNomor(e.target.value);
                      setErr((x) => ({ ...x, nomor: '' }));
                    }}
                    placeholder='Kosongkan untuk nomor otomatis'
                    maxLength={50}
                    invalid={!!err.nomor}
                  />
                </Field>
              </div>
              <Field label='Keterangan'>
                <TrTextarea
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  maxLength={2000}
                  rows={3}
                />
              </Field>
              <div className='flex flex-wrap items-center justify-end gap-3'>
                <TrButton
                  variant='ghost'
                  onClick={() => submit('draf')}
                  loading={pending === 'draf'}
                  loadingText='Menyimpan…'
                  disabled={simpan.isPending}
                >
                  Simpan draf
                </TrButton>
                <TrButton
                  icon={<Lu.Eye className='size-4' />}
                  onClick={() => submit('pratinjau')}
                  loading={pending === 'pratinjau'}
                  loadingText='Menyimpan…'
                  disabled={simpan.isPending}
                >
                  Pratinjau surat
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Kop', value: kop },
                {
                  label: 'Penanda tangan',
                  value: surat?.penanda_tangan || (kop && `Kepala ${kop}`)
                }
              ]}
            />
            <ProgressPanel steps={progresSurat(0)} />
          </>
        }
      />
    </>
  );
}
