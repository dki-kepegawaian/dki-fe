'use client';

// P1 Buat Pengajuan Pensiun (pilih guru) + P2 Unggah Berkas Pensiun (operator sekolah).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import { Badge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  EmptyState,
  Field,
  FieldHint,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  Skeleton,
  SummaryPanel,
  TrButton,
  TrCheckbox,
  TrInput,
  TrSelect
} from '@/components/teralur/ui';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useMe } from '@/features/auth/api/queries';
import { nip, tglPanjang } from '@/lib/format';
import { cariPendidikQuery, pensiunKeys, perkiraanQuery, persyaratanQuery } from '../api/queries';
import { ajukanPensiun } from '../api/service';
import type { JenisBerkas, Perkiraan, StatusNikah } from '../api/types';
import { UnggahSlot, useUnggahBerkas } from './berkas-unggah';
import {
  KelompokTitle,
  hariIni,
  kelompokkan,
  LinkButton,
  masaKerjaLabel,
  pangkatGol,
  pesanGalat,
  progresOperator,
  STATUS_NIKAH
} from './shared';

const inisial = (nama: string) =>
  nama
    .replace(/^(Drs?|Hj?|Ir)\.?\s+/i, '')
    .split(/[\s,]+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !w.includes('.'))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

function useDebounced<T>(v: T, ms = 350) {
  const [d, setD] = React.useState(v);
  React.useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/* ---------------------------------------------------------------- Dialog daftar berkas */

function DaftarBerkasDialog({
  open,
  onOpenChange,
  list
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  list: JenisBerkas[];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='bg-surface flex max-h-[85vh] w-[520px] max-w-[calc(100%-2rem)] flex-col gap-4 overflow-y-auto rounded-[20px] p-7 ring-0 sm:max-w-[520px]'>
        <DialogTitle className='text-ink text-[22px] leading-[1.3] font-semibold'>
          {list.length} berkas yang dibutuhkan
        </DialogTitle>
        <p className='text-ink-2 text-[13px] leading-[1.5]'>
          Siapkan dalam bentuk PDF, maks. 2 MB per berkas.
        </p>
        {kelompokkan(list).map((g) => (
          <div key={g.kelompok} className='flex flex-col gap-2'>
            <KelompokTitle nama={g.kelompok} jumlah={g.items.length} />
            <ol className='flex flex-col gap-1.5'>
              {g.items.map(({ item, no }) => (
                <li key={item.kode} className='text-ink flex gap-2.5 text-sm leading-[1.4]'>
                  <span className='text-ink-3 w-5 shrink-0 text-right text-[13px]'>{no}</span>
                  {item.label}
                </li>
              ))}
            </ol>
          </div>
        ))}
        <div className='flex justify-end'>
          <TrButton variant='secondary' onClick={() => onOpenChange(false)}>
            Tutup
          </TrButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- Langkah 1 */

interface Pilihan {
  perkiraan: Perkiraan;
  statusNikah: StatusNikah;
  aps: boolean;
  /** YYYY-MM untuk pensiun atas permintaan sendiri (TMT selalu tanggal 1). */
  bulanAps: string;
}

/** Bulan paling awal untuk TMT: bulan depan, karena TMT (tanggal 1) harus di masa depan. */
const bulanDepan = () => {
  const [t, b] = hariIni().split('-').map(Number);
  return b === 12 ? `${t + 1}-01` : `${t}-${String(b + 1).padStart(2, '0')}`;
};

function KartuGuru({ d, sekolah }: { d: Perkiraan; sekolah?: string | null }) {
  const p = d.pendidik;
  return (
    <div className='bg-sunken flex flex-col gap-4 rounded-[14px] p-5'>
      <div className='flex items-center gap-3'>
        <span className='bg-selected text-action flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold'>
          {inisial(p.nama)}
        </span>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-[15px] font-medium'>{p.nama}</p>
          <p className='text-ink-2 text-xs'>
            {[p.jabatan, d.sekolah?.nama ?? sekolah].filter(Boolean).join(' · ')}
          </p>
        </div>
        <Badge tone='selesai'>Data ditemukan</Badge>
      </div>
      <div className='border-line grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-3'>
        {[
          ['Pangkat/gol.', pangkatGol(p)],
          ['Tanggal lahir', tglPanjang(p.tanggal_lahir)],
          ['Masa kerja', masaKerjaLabel(d.masa_kerja)]
        ].map(([l, v]) => (
          <div key={l} className='flex flex-col gap-0.5 leading-[1.4]'>
            <span className='text-ink-2 text-xs'>{l}</span>
            <span className='text-ink text-[15px] font-medium'>{v || '—'}</span>
          </div>
        ))}
      </div>
      {d.tmt_pensiun_bup && (
        <div className='bg-surface flex items-center gap-3 rounded-[10px] px-5 py-3'>
          <Lu.CalendarDays className='text-action size-[18px] shrink-0' />
          <p className='text-ink text-[15px] leading-[1.4] font-semibold'>
            TMT pensiun {tglPanjang(d.tmt_pensiun_bup)} (batas usia {d.batas_usia} tahun)
          </p>
        </div>
      )}
    </div>
  );
}

function LangkahGuru({
  pilihan,
  onPilih,
  onLanjut
}: {
  pilihan: Pilihan | null;
  onPilih: (p: Pilihan | null) => void;
  onLanjut: () => void;
}) {
  const { data: me } = useMe();
  const [q, setQ] = React.useState(pilihan ? nip(pilihan.perkiraan.pendidik.nip) : '');
  const [dipilih, setPendidikId] = React.useState(pilihan?.perkiraan.pendidik.id ?? '');
  const [lihat, setLihat] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const search = useDebounced(/^[\d\s]+$/.test(q) ? q.replace(/\s/g, '') : q.trim());
  const cari = useQuery(cariPendidikQuery(dipilih ? '' : search));
  // NIP lengkap yang cocok persis → langsung terpilih.
  const pendidikId = dipilih || cari.data?.find((p) => p.nip && p.nip === search)?.id || '';
  const perkiraan = useQuery(perkiraanQuery(pendidikId));
  const persyaratan = useQuery(persyaratanQuery(pilihan?.statusNikah ?? 'menikah'));
  const jumlah = persyaratan.data?.length ?? 14;

  React.useEffect(() => {
    if (!perkiraan.data) return;
    if (pilihan?.perkiraan.pendidik.id === perkiraan.data.pendidik.id) return;
    onPilih({
      perkiraan: perkiraan.data,
      statusNikah: 'menikah',
      aps: perkiraan.data.kendala.length > 0,
      bulanAps: ''
    });
  }, [perkiraan.data, pilihan, onPilih]);

  const d = pilihan?.perkiraan.pendidik.id === pendidikId ? pilihan.perkiraan : undefined;
  const sudahAda = d?.pengajuan_nomor;
  const bukanPns = d && d.pendidik.status_kepegawaian !== 'PNS';
  const bisaBup = d && d.kendala.length === 0 && d.tmt_pensiun_bup;
  const apsValid =
    pilihan?.aps && /^\d{4}-\d{2}$/.test(pilihan.bulanAps) && pilihan.bulanAps >= bulanDepan();
  const siap = !!d && !sudahAda && !bukanPns && (pilihan?.aps ? apsValid : bisaBup);

  const hasil = !pendidikId && search.length >= 3 ? cari.data : undefined;
  let nipError: string | undefined;
  if (touched && !pendidikId) {
    if (!q.trim()) nipError = 'Masukkan NIP guru.';
    else if (hasil && hasil.length === 0)
      nipError = 'Guru dengan NIP ini tidak ditemukan di sekolah Anda.';
  }

  return (
    <>
      <PageTitle
        back={{
          href: '/dashboard/pensiun',
          label: 'Kembali ke daftar pensiun'
        }}
        title='Buat pengajuan pensiun'
        description='Langkah 1 dari 2 · Pilih guru yang akan pensiun'
      />
      <DetailLayout
        main={
          <Panel className='flex flex-col gap-5'>
            <PanelTitle>Guru yang diajukan</PanelTitle>
            <Field label='NIP guru' required error={nipError} hint='Masukkan 18 digit NIP.'>
              <div className='relative'>
                <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2' />
                <TrInput
                  value={q}
                  invalid={!!nipError}
                  placeholder='Cari NIP atau nama guru'
                  className='pl-11'
                  onBlur={() => setTouched(true)}
                  onChange={(e) => {
                    setQ(e.target.value);
                    if (pendidikId) {
                      setPendidikId('');
                      if (pilihan) onPilih(null);
                    }
                  }}
                />
              </div>
            </Field>
            {hasil && hasil.length > 0 && (
              <ul className='border-line -mt-2 flex flex-col overflow-hidden rounded-[12px] border'>
                {hasil.map((p) => (
                  <li key={p.id} className='border-line border-t first:border-t-0'>
                    <button
                      type='button'
                      onClick={() => {
                        setPendidikId(p.id);
                        setQ(nip(p.nip) || p.nama);
                      }}
                      className='hover:bg-sunken flex w-full cursor-pointer flex-col gap-0.5 px-4 py-2.5 text-left leading-[1.4]'
                    >
                      <span className='text-ink text-sm font-medium'>{p.nama}</span>
                      <span className='text-ink-2 text-xs'>
                        {[nip(p.nip), p.status_kepegawaian, p.jabatan].filter(Boolean).join(' · ')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {pendidikId && perkiraan.isPending && (
              <Skeleton className='h-40 w-full rounded-[14px]' />
            )}
            {perkiraan.isError && (
              <Callout tone='error' title='Data guru tidak bisa dimuat'>
                {pesanGalat(perkiraan.error)}
              </Callout>
            )}
            {d && (
              <>
                <KartuGuru d={d} sekolah={me?.sekolah_nama} />
                {sudahAda ? (
                  <Callout tone='warning' title='Guru ini sudah punya pengajuan pensiun'>
                    Nomor {d.pengajuan_nomor}. Pantau statusnya di daftar pensiun.
                  </Callout>
                ) : bukanPns ? (
                  <Callout tone='warning' title='Guru ini tidak bisa diajukan pensiun'>
                    <ul className='list-disc pl-4'>
                      {d.kendala.map((k) => (
                        <li key={k}>{k}</li>
                      ))}
                    </ul>
                  </Callout>
                ) : (
                  <>
                    <Field
                      label='Status pernikahan'
                      required
                      hint='Menentukan berkas yang wajib diunggah.'
                      className='sm:max-w-[320px]'
                    >
                      <TrSelect
                        value={pilihan?.statusNikah}
                        onChange={(e) =>
                          pilihan &&
                          onPilih({ ...pilihan, statusNikah: e.target.value as StatusNikah })
                        }
                      >
                        {Object.entries(STATUS_NIKAH).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </TrSelect>
                    </Field>
                    {d.kendala.length > 0 && (
                      <Callout tone='warning' title='Belum bisa diajukan dengan batas usia'>
                        <ul className='list-disc pl-4'>
                          {d.kendala.map((k) => (
                            <li key={k}>{k}</li>
                          ))}
                        </ul>
                      </Callout>
                    )}
                    <div className='flex flex-col gap-3'>
                      <TrCheckbox
                        checked={!!pilihan?.aps}
                        onChange={(v) => pilihan && onPilih({ ...pilihan, aps: v })}
                        label='Pensiun atas permintaan sendiri (TMT sebelum batas usia)'
                      />
                      {pilihan?.aps && (
                        <Field
                          label='TMT pensiun'
                          required
                          error={
                            pilihan.bulanAps && !apsValid
                              ? 'Pilih bulan depan atau sesudahnya.'
                              : undefined
                          }
                          hint='TMT selalu tanggal 1 pada bulan yang dipilih.'
                          className='sm:max-w-[320px]'
                        >
                          <TrInput
                            type='month'
                            value={pilihan.bulanAps}
                            min={bulanDepan()}
                            invalid={!!pilihan.bulanAps && !apsValid}
                            onChange={(e) => onPilih({ ...pilihan, bulanAps: e.target.value })}
                          />
                        </Field>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
            <div className='flex flex-wrap items-center gap-3 pt-1'>
              <button
                type='button'
                onClick={() => setLihat(true)}
                className='text-action inline-flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm font-medium hover:underline'
              >
                <Lu.Files className='size-4' />
                Lihat {jumlah} berkas yang dibutuhkan
              </button>
              <div className='flex-1' />
              <LinkButton href='/dashboard/pensiun' variant='secondary'>
                Batal
              </LinkButton>
              <TrButton
                disabled={!siap}
                onClick={() => {
                  setTouched(true);
                  if (siap) onLanjut();
                }}
              >
                Lanjut unggah berkas
                <Lu.ChevronRight className='size-4' />
              </TrButton>
            </div>
            <DaftarBerkasDialog
              open={lihat}
              onOpenChange={setLihat}
              list={persyaratan.data ?? []}
            />
          </Panel>
        }
        aside={
          <ProgressPanel
            steps={[
              {
                label: `Guru siapkan ${jumlah} berkas`,
                note: 'Di luar sistem',
                state: 'done'
              },
              { label: 'Pilih guru', note: 'Anda', state: 'current' },
              { label: `Unggah ${jumlah} berkas & ajukan`, state: 'todo' },
              { label: 'Sudin verifikasi berkas', state: 'todo' },
              {
                label: 'Usulan ke BKD hingga SK terbit',
                note: 'Di luar sistem',
                state: 'todo'
              }
            ]}
          />
        }
      />
    </>
  );
}

/* ---------------------------------------------------------------- Langkah 2 */

function LangkahBerkas({
  pilihan,
  unggahan,
  onKembali
}: {
  pilihan: Pilihan;
  unggahan: ReturnType<typeof useUnggahBerkas>;
  onKembali: () => void;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const persyaratan = useQuery(persyaratanQuery(pilihan.statusNikah));
  const { slots, pick, ids, uploading } = unggahan;
  const [periksa, setPeriksa] = React.useState(false);
  const d = pilihan.perkiraan;
  const list = persyaratan.data ?? [];
  const total = list.length || d.jumlah_berkas_wajib || 14;
  const lengkap = list.filter((j) => ids[j.kode]).length;
  const siap = lengkap === total && periksa && !uploading;
  const tmt = pilihan.aps ? `${pilihan.bulanAps}-01` : (d.tmt_pensiun_bup ?? '');

  const ajukan = useMutation({
    mutationFn: () =>
      ajukanPensiun({
        pendidik_id: d.pendidik.id,
        jenis: pilihan.aps ? 'atas_permintaan_sendiri' : 'batas_usia',
        status_nikah: pilihan.statusNikah,
        tmt_pensiun: pilihan.aps ? tmt : undefined,
        pernyataan_diperiksa: periksa,
        // Status pernikahan bisa berubah setelah mengunggah: kirim hanya berkas yang diminta.
        berkas: Object.fromEntries(list.map((j) => [j.kode, ids[j.kode]]))
      }),
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: pensiunKeys.all });
      toast.success('Pengajuan pensiun terkirim', {
        description: `${p.nomor} · ${p.pendidik?.nama ?? d.pendidik.nama}`
      });
      router.push(`/dashboard/pensiun/${p.id}`);
    },
    onError: (e) => toast.error('Pengajuan gagal dikirim', { description: pesanGalat(e) })
  });

  return (
    <>
      <KembaliButton onClick={onKembali} />
      <PageTitle
        title={`Unggah ${total} berkas pensiun`}
        description={`Langkah 2 dari 2 · ${d.pendidik.nama}`}
      />
      <DetailLayout
        main={
          <Panel className='flex flex-col gap-4 p-5'>
            <div className='flex flex-col gap-3'>
              <PanelTitle
                action={
                  <span className='bg-selected text-action rounded-full px-2.5 py-1 text-xs leading-[1.4] font-semibold'>
                    {lengkap} dari {total} berkas
                  </span>
                }
              >
                Berkas pengajuan
              </PanelTitle>
              <div className='bg-sunken h-1.5 w-full overflow-hidden rounded-full'>
                <div
                  className='bg-action h-full rounded-full transition-[width]'
                  style={{ width: `${(lengkap / total) * 100}%` }}
                />
              </div>
            </div>
            {persyaratan.isPending && <Skeleton className='h-40 w-full rounded-[12px]' />}
            {kelompokkan(list).map((g) => (
              <div key={g.kelompok} className='flex flex-col gap-2.5'>
                <KelompokTitle nama={g.kelompok} jumlah={g.items.length} />
                {g.items.map(({ item }) => (
                  <UnggahSlot
                    key={item.kode}
                    label={item.label}
                    slot={slots[item.kode]}
                    onPick={(f) => pick(item.kode, f)}
                  />
                ))}
              </div>
            ))}
            <div className='border-line flex flex-col gap-1 border-t pt-4'>
              <TrCheckbox
                checked={periksa}
                onChange={setPeriksa}
                label={
                  <span className='text-ink font-medium'>
                    Saya sudah memeriksa isi setiap berkas
                  </span>
                }
              />
              <div className='pl-[26px]'>
                <FieldHint>
                  Nama, NIP, dan tanggal pada dokumen sesuai data guru. Sistem tidak membaca isi
                  berkas.
                </FieldHint>
              </div>
            </div>
            <div className='flex flex-wrap items-center gap-3'>
              {!siap && (
                <p className='text-st-tindakan-fg flex flex-1 items-center gap-1.5 text-xs leading-[1.4]'>
                  <Lu.CircleAlert className='size-3.5 shrink-0' />
                  {uploading
                    ? 'Tunggu hingga semua berkas selesai diunggah.'
                    : `Lengkapi ${total} berkas dan centang pernyataan untuk mengajukan.`}
                </p>
              )}
              <div className='flex-1' />
              <TrButton
                disabled={!siap}
                loading={ajukan.isPending}
                loadingText='Mengirim…'
                icon={<Lu.Send className='size-4' />}
                onClick={() => ajukan.mutate()}
              >
                Ajukan
              </TrButton>
            </div>
          </Panel>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Nama', value: d.pendidik.nama },
                { label: 'Pangkat/gol.', value: pangkatGol(d.pendidik) },
                { label: 'Status pernikahan', value: STATUS_NIKAH[pilihan.statusNikah] },
                {
                  label: 'TMT pensiun',
                  value: pilihan.aps
                    ? `${tglPanjang(tmt)} (atas permintaan sendiri)`
                    : `${tglPanjang(tmt)} (BUP ${d.batas_usia} tahun)`
                }
              ]}
            />
            <ProgressPanel steps={progresOperator('baru', total)} />
          </>
        }
      />
    </>
  );
}

function KembaliButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='text-action -mb-1 inline-flex w-fit cursor-pointer items-center gap-1.5 text-sm font-medium hover:underline'
    >
      <Lu.ArrowLeft className='size-4' />
      Kembali ke data guru
    </button>
  );
}

/* ---------------------------------------------------------------- Halaman */

export function AjukanPensiun() {
  const { data: me } = useMe();
  const [step, setStep] = React.useState<1 | 2>(1);
  const [pilihan, setPilihan] = React.useState<Pilihan | null>(null);
  // Berkas disimpan di sini supaya tidak hilang saat kembali ke langkah 1.
  const unggahan = useUnggahBerkas();
  const [pemilik, setPemilik] = React.useState('');
  const onPilih = React.useCallback((p: Pilihan | null) => setPilihan(p), []);
  const pindah = (s: 1 | 2) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };
  const lanjut = () => {
    const id = pilihan?.perkiraan.pendidik.id ?? '';
    if (id !== pemilik) unggahan.kosongkan();
    setPemilik(id);
    pindah(2);
  };
  if (!me) return <TrPage crumb='Pensiun / Buat pengajuan'>{null}</TrPage>;
  if (me.role !== 'operator_sekolah')
    return (
      <TrPage crumb='Pensiun / Buat pengajuan'>
        <Panel>
          <EmptyState
            icon={<Lu.Lock className='size-5' />}
            title='Tidak punya akses'
            description='Pengajuan pensiun diisi oleh Operator Sekolah.'
          />
        </Panel>
      </TrPage>
    );
  return (
    <TrPage
      crumb={step === 1 ? 'Pensiun / Buat pengajuan' : 'Pensiun / Buat pengajuan / Unggah berkas'}
    >
      {step === 2 && pilihan ? (
        <LangkahBerkas pilihan={pilihan} unggahan={unggahan} onKembali={() => pindah(1)} />
      ) : (
        <LangkahGuru pilihan={pilihan} onPilih={onPilih} onLanjut={lanjut} />
      )}
    </TrPage>
  );
}
