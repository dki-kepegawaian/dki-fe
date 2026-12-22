'use client';

// DS1 Laporkan Dugaan Pelanggaran (operator sekolah).

import { useQuery } from '@tanstack/react-query';
import { useMe } from '@/features/auth/api/queries';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import {
  Callout,
  DetailLayout,
  EmptyState,
  Field,
  InfoGrid,
  PageTitle,
  Panel,
  TrButton,
  TrCheckbox,
  TrInput,
  TrSelect,
  TrTextarea,
  controlCls
} from '@/components/teralur/ui';
import { nip } from '@/lib/format';
import { cn } from '@/lib/utils';
import { cariPendidik, laporDisiplin } from '../api/service';
import type { Kronologi, PendidikCari } from '../api/types';
import { JENIS_PELANGGARAN } from '../constants';
import {
  AksesTerbatas,
  CardTitle,
  DateInput,
  ProgresDisiplin,
  UploadRow,
  hariIni,
  useKasusMutation
} from './parts';

function useDebounced<T>(v: T, ms = 300) {
  const [x, setX] = React.useState(v);
  React.useEffect(() => {
    const t = setTimeout(() => setX(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return x;
}

function PegawaiPicker({
  value,
  onChange,
  error
}: {
  value: PendidikCari | null;
  onChange: (p: PendidikCari | null) => void;
  error?: string;
}) {
  const [q, setQ] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const term = useDebounced(q.trim());
  const res = useQuery({
    queryKey: ['disiplin', 'cari-pendidik', term],
    queryFn: () => cariPendidik(term),
    enabled: term.length >= 2
  });

  return (
    <div className='flex flex-col gap-4'>
      <Field label='NIP pegawai' required error={error}>
        <div className='relative'>
          <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
          <input
            value={value && !open ? nip(value.nip) || value.nama : q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              if (value) onChange(null);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder='Cari NIP atau nama guru'
            className={cn(controlCls(!!error), 'pl-10')}
          />
          {open && term.length >= 2 && (
            <div className='bg-surface border-line absolute top-full right-0 left-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-[12px] border p-1 shadow-lg'>
              {res.isPending ? (
                <p className='text-ink-2 px-3 py-2.5 text-[13px]'>Mencari…</p>
              ) : (res.data?.data.length ?? 0) === 0 ? (
                <p className='text-ink-2 px-3 py-2.5 text-[13px]'>
                  Tidak ada guru dengan NIP atau nama itu di sekolah Anda.
                </p>
              ) : (
                res.data?.data.map((p) => (
                  <button
                    key={p.id}
                    type='button'
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onChange(p);
                      setQ('');
                      setOpen(false);
                    }}
                    className='hover:bg-sunken flex w-full cursor-pointer flex-col items-start rounded-[8px] px-3 py-2 text-left leading-[1.4]'
                  >
                    <span className='text-ink text-[13px] font-medium'>{p.nama}</span>
                    <span className='text-ink-2 text-xs'>
                      {[nip(p.nip), p.status_kepegawaian, p.jabatan].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </Field>
      {value && (
        <div className='bg-sunken rounded-[12px] p-4'>
          <InfoGrid
            columns={3}
            items={[
              { label: 'Nama', value: value.nama },
              {
                label: 'Pangkat/golongan',
                value: [value.golongan, value.pangkat].filter(Boolean).join(' · ')
              },
              { label: 'Jabatan', value: value.jabatan },
              { label: 'Status', value: value.status_kepegawaian }
            ]}
          />
        </div>
      )}
      {value?.status_kepegawaian === 'KKI' && (
        <Callout tone='warning' title='Pegawai ini tidak bisa dilaporkan di sini'>
          Sikap Disiplin hanya untuk ASN (PNS dan PPPK).
        </Callout>
      )}
    </div>
  );
}

type Errors = Partial<
  Record<'pegawai' | 'jenis' | 'uraian' | 'kronologi' | 'bukti' | 'pernyataan', string>
>;

export function LaporForm() {
  const router = useRouter();
  const { data: me } = useMe();
  const [pegawai, setPegawai] = React.useState<PendidikCari | null>(null);
  const [jenis, setJenis] = React.useState('');
  const [uraian, setUraian] = React.useState('');
  const [kronologi, setKronologi] = React.useState<Kronologi[]>([{ tanggal: '', kejadian: '' }]);
  const [buktiAwal, setBuktiAwal] = React.useState<File | null>(null);
  const [pendukung, setPendukung] = React.useState<File[]>([]);
  const [pernyataan, setPernyataan] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({});
  const [hasilPin, setHasilPin] = React.useState<{
    id: string;
    nomor: string;
    pin: string;
  } | null>(null);
  const pendukungRef = React.useRef<HTMLInputElement>(null);

  const kirim = useKasusMutation(undefined, laporDisiplin, 'Laporan terkirim', (res) => {
    if (res.pin) {
      setHasilPin({ id: res.id, nomor: res.nomor, pin: res.pin });
      return;
    }
    router.push(`/dashboard/disiplin/${res.id}`);
  });

  const setBaris = (i: number, patch: Partial<Kronologi>) =>
    setKronologi((k) => k.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const submit = () => {
    const e: Errors = {};
    if (!pegawai) e.pegawai = 'Pilih pegawai terlapor.';
    else if (pegawai.status_kepegawaian === 'KKI')
      e.pegawai = 'Pilih pegawai berstatus PNS atau PPPK.';
    if (!jenis) e.jenis = 'Pilih jenis dugaan pelanggaran.';
    if (!uraian.trim()) e.uraian = 'Uraikan fakta yang tercatat.';
    const isi = kronologi.filter((k) => k.tanggal || k.kejadian.trim());
    if (isi.length === 0 || isi.some((k) => !k.tanggal || !k.kejadian.trim()))
      e.kronologi = 'Isi tanggal dan kejadian pada setiap baris kronologi.';
    else if (isi.some((k) => k.tanggal > hariIni()))
      e.kronologi = 'Tanggal kronologi tidak boleh di masa depan.';
    if (!buktiAwal) e.bukti = 'Unggah bukti awal.';
    if (!pernyataan) e.pernyataan = 'Centang pernyataan sebelum mengirim.';
    setErrors(e);
    if (Object.keys(e).length) return;
    kirim.mutate({
      pendidik_id: pegawai!.id,
      jenis_pelanggaran: jenis,
      uraian: uraian.trim(),
      kronologi: isi.map((k) => ({ tanggal: k.tanggal, kejadian: k.kejadian.trim() })),
      pernyataan,
      bukti_awal: buktiAwal!,
      bukti_pendukung: pendukung
    });
  };

  if (me && me.role !== 'operator_sekolah')
    return (
      <Panel>
        <EmptyState
          icon={<Lu.Lock className='size-5' />}
          title='Tidak punya akses'
          description='Laporan dugaan pelanggaran diisi oleh Operator Sekolah.'
        />
      </Panel>
    );

  return (
    <div className='flex w-full flex-col gap-5'>
      <PageTitle
        back={{ href: '/dashboard/disiplin', label: 'Kembali ke Sikap Disiplin' }}
        title='Laporkan dugaan pelanggaran'
        description='Isi fakta yang tercatat, bukan kesimpulan.'
        action={<AksesTerbatas />}
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Pegawai terlapor</CardTitle>
              <PegawaiPicker value={pegawai} onChange={setPegawai} error={errors.pegawai} />
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <CardTitle>Dugaan pelanggaran</CardTitle>
              <Field label='Jenis dugaan pelanggaran' required error={errors.jenis}>
                <TrSelect
                  value={jenis}
                  invalid={!!errors.jenis}
                  onChange={(e) => setJenis(e.target.value)}
                >
                  <option value=''>Pilih jenis dugaan</option>
                  {JENIS_PELANGGARAN.map((j) => (
                    <option key={j.value} value={j.value}>
                      {j.label}
                    </option>
                  ))}
                </TrSelect>
              </Field>
              <Field label='Uraian' required error={errors.uraian}>
                <TrTextarea
                  rows={3}
                  maxLength={5000}
                  value={uraian}
                  invalid={!!errors.uraian}
                  onChange={(e) => setUraian(e.target.value)}
                />
              </Field>
              <Field label='Kronologi' required error={errors.kronologi}>
                <div className='flex flex-col gap-3'>
                  {kronologi.map((k, i) => (
                    <div key={i} className='flex items-start gap-2'>
                      <div className='w-[150px] shrink-0 sm:w-[170px]'>
                        <DateInput
                          aria-label={`Tanggal kejadian ${i + 1}`}
                          value={k.tanggal}
                          max={hariIni()}
                          onChange={(v) => setBaris(i, { tanggal: v })}
                        />
                      </div>
                      <TrInput
                        value={k.kejadian}
                        placeholder='Kejadian'
                        aria-label={`Kejadian ${i + 1}`}
                        onChange={(e) => setBaris(i, { kejadian: e.target.value })}
                      />
                      <button
                        type='button'
                        aria-label='Hapus baris kronologi'
                        disabled={kronologi.length === 1}
                        onClick={() => setKronologi((x) => x.filter((_, j) => j !== i))}
                        className='text-ink-2 hover:bg-sunken mt-2.5 cursor-pointer rounded-md p-1.5 disabled:opacity-40'
                      >
                        <Lu.Trash2 className='size-4' />
                      </button>
                    </div>
                  ))}
                  <TrButton
                    variant='ghost'
                    size='sm'
                    className='w-fit'
                    icon={<Lu.Plus className='size-4' />}
                    onClick={() => setKronologi((x) => [...x, { tanggal: '', kejadian: '' }])}
                  >
                    Tambah baris kronologi
                  </TrButton>
                </div>
              </Field>
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <CardTitle>Bukti awal</CardTitle>
              <Field error={errors.bukti}>
                <UploadRow
                  title='Bukti awal'
                  hint='Rekap presensi atau catatan pelanggaran · PDF, JPG, PNG, maks. 10 MB'
                  file={buktiAwal}
                  onChange={setBuktiAwal}
                  invalid={!!errors.bukti}
                />
              </Field>
              {pendukung.map((f, i) => (
                <UploadRow
                  key={i}
                  title='Bukti pendukung lain'
                  file={f}
                  onChange={(nf) =>
                    setPendukung((x) =>
                      nf ? x.map((y, j) => (j === i ? nf : y)) : x.filter((_, j) => j !== i)
                    )
                  }
                />
              ))}
              {pendukung.length < 5 && (
                <div className='bg-sunken border-line flex w-full items-center gap-3 rounded-[12px] border px-4 py-3'>
                  <input
                    ref={pendukungRef}
                    type='file'
                    accept='.pdf,.jpg,.jpeg,.png'
                    className='hidden'
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPendukung((x) => [...x, f]);
                      e.target.value = '';
                    }}
                  />
                  <div className='bg-surface text-ink flex size-9 shrink-0 items-center justify-center rounded-[10px]'>
                    <Lu.Upload className='size-[18px]' />
                  </div>
                  <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
                    <p className='text-ink text-sm font-medium'>Bukti pendukung lain (opsional)</p>
                    <p className='text-ink-2 text-xs'>
                      Notula pembinaan, surat teguran · PDF, JPG, PNG, maks. 10 MB
                    </p>
                  </div>
                  <TrButton
                    variant='secondary'
                    size='sm'
                    aria-label='Pilih file bukti pendukung lain'
                    onClick={() => pendukungRef.current?.click()}
                  >
                    Pilih file
                  </TrButton>
                </div>
              )}
              <div className='border-line flex flex-col gap-1.5 border-t pt-4'>
                <TrCheckbox
                  checked={pernyataan}
                  onChange={setPernyataan}
                  label='Saya menyatakan laporan ini disusun berdasarkan data yang benar'
                />
                {errors.pernyataan && (
                  <p className='text-st-ditolak-fg text-xs'>{errors.pernyataan}</p>
                )}
              </div>
              <div className='flex justify-end'>
                <TrButton
                  loading={kirim.isPending}
                  loadingText='Mengirim…'
                  icon={<Lu.Send className='size-4' />}
                  onClick={submit}
                >
                  Kirim laporan
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <ProgresDisiplin
            peran='operator'
            footer='Jika laporan kurang lengkap, Sudin meminta kelengkapan.'
          />
        }
      />
      <Dialog
        open={hasilPin !== null}
        onOpenChange={(open) => {
          if (!open && hasilPin) {
            setHasilPin(null);
            router.push('/dashboard/disiplin');
          }
        }}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-base font-semibold'>
              <Lu.KeyRound className='text-action size-5' />
              Simpan PIN akses status kasus
            </DialogTitle>
            <DialogDescription className='text-ink-2 text-[13px] leading-[1.5]'>
              Laporan <span className='text-ink font-medium'>{hasilPin?.nomor}</span> sudah diterima
              Sudin. Status laporan disamarkan dan seluruh berkas hanya dapat diakses oleh Sudin.
            </DialogDescription>
          </DialogHeader>
          <div className='bg-sunken border-line flex flex-col items-center gap-2 rounded-[12px] border p-4 text-center'>
            <span className='text-ink-2 text-xs'>PIN akses (6 digit)</span>
            <span className='text-ink font-mono text-3xl font-bold tracking-[0.28em]'>
              {hasilPin?.pin}
            </span>
            <TrButton
              variant='secondary'
              size='sm'
              icon={<Lu.Copy className='size-3.5' />}
              onClick={async () => {
                if (!hasilPin) return;
                await navigator.clipboard?.writeText(hasilPin.pin).catch(() => undefined);
                toast.success('PIN disalin ke papan klip');
              }}
            >
              Salin PIN
            </TrButton>
          </div>
          <p className='text-st-tindakan-fg bg-st-tindakan-bg rounded-[10px] px-3 py-2 text-xs leading-[1.5]'>
            PIN ini hanya ditampilkan <strong>satu kali</strong>. Catat atau simpan dengan aman;
            jika lupa, hubungi Staf Sudin untuk reset PIN.
          </p>
          <DialogFooter>
            <TrButton
              className='w-full sm:w-auto'
              onClick={() => {
                setHasilPin(null);
                router.push('/dashboard/disiplin');
              }}
            >
              Saya sudah menyimpan PIN
            </TrButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
