'use client';

// Layar staf Sudin: DS2 Verifikasi awal, DS4 Pemanggilan & pemeriksaan, DS5 Rekomendasi hukuman,
// DS7 Catat keputusan & tindak lanjut.

import { useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { TrSelect } from '@/components/teralur/pilihan';
import { DateInput } from '@/components/teralur/tanggal';
import {
  Callout,
  DetailLayout,
  Field,
  FileRow,
  Panel,
  SummaryPanel,
  TrButton,
  TrCheckbox,
  TrInput,
  TrTextarea
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { rentang, tgl, tglJam } from '@/lib/format';
import { besok, hariLiburQuery, hitungHariKerja, tambahHariKerja } from '@/lib/hari-kerja';
import {
  ajukanRekomendasi,
  catatKeputusan,
  kirimLaporanPelaksanaan,
  simpanPemeriksaan,
  simpanTindakLanjut,
  tutupKasus,
  verifikasiDisiplin
} from '../api/service';
import type { Disiplin, Tingkat, Verifikasi } from '../api/types';
import {
  LABEL_BERKAS,
  TINGKAT,
  hukumanBermasa,
  hukumanByTingkat,
  tingkatLabel
} from '../constants';
import {
  BerkasItem,
  CardTitle,
  KasusHeader,
  LaporanCard,
  LihatButton,
  Pill,
  ProgresDisiplin,
  RingkasanPegawai,
  Segmented,
  UploadRow,
  berkasJenis,
  hariIni,
  useKasusMutation
} from './parts';

const BACK = { href: '/dashboard/disiplin', label: 'Kembali ke rekap kasus' };

/** "14 hari kerja lagi" dari hari ini ke tanggal. */
function sisaHariKerja(to?: string | null, libur?: string[]) {
  if (!to) return '';
  if (to < hariIni()) return 'lewat tenggat';
  return `${hitungHariKerja(besok(hariIni()), to, libur)} hari kerja lagi`;
}

/* ================================================================ DS2 */

export function VerifikasiScreen({ d }: { d: Disiplin }) {
  const { data: me } = useMe();
  const [cek, setCek] = React.useState({
    identitas_sesuai: false,
    kronologi_jelas: false,
    bukti_memadai: false,
    dalam_kewenangan: false
  });
  const [keputusan, setKeputusan] = React.useState<Verifikasi['keputusan']>();
  const [catatan, setCatatan] = React.useState('');
  const { data: libur } = useQuery(hariLiburQuery());
  const [batasIsi, setBatas] = React.useState<string>();
  const batas = batasIsi ?? tambahHariKerja(hariIni(), 10, libur);
  const [err, setErr] = React.useState<{ keputusan?: string; catatan?: string }>({});
  const [confirm, setConfirm] = React.useState(false);
  const semua = Object.values(cek).every(Boolean);

  const m = useKasusMutation(
    d,
    () =>
      verifikasiDisiplin(d.id, {
        keputusan: keputusan!,
        ...cek,
        catatan: catatan.trim() || undefined,
        batas_kelengkapan: keputusan === 'perlu_kelengkapan' ? batas : undefined
      }),
    keputusan === 'layak'
      ? 'Kasus diteruskan ke pemeriksaan'
      : keputusan === 'perlu_kelengkapan'
        ? 'Permintaan kelengkapan terkirim'
        : 'Kasus tidak dilanjutkan',
    () => setConfirm(false)
  );

  const submit = () => {
    const e: typeof err = {};
    if (!keputusan) e.keputusan = 'Pilih keputusan verifikasi awal.';
    else if (keputusan === 'layak' && !semua)
      e.keputusan = 'Layak diproses hanya bila seluruh daftar periksa terpenuhi.';
    if ((keputusan === 'perlu_kelengkapan' || keputusan === 'tidak_layak') && !catatan.trim())
      e.catatan =
        keputusan === 'tidak_layak' ? 'Tulis alasan tidak layak.' : 'Tulis daftar kekurangan.';
    setErr(e);
    if (Object.keys(e).length) return;
    if (keputusan === 'tidak_layak') setConfirm(true);
    else m.mutate(undefined);
  };

  const items: { key: keyof typeof cek; label: string }[] = [
    { key: 'identitas_sesuai', label: 'Identitas pegawai sesuai data kepegawaian' },
    { key: 'kronologi_jelas', label: 'Kronologi jelas dan bertanggal' },
    { key: 'bukti_memadai', label: 'Bukti awal memadai' },
    {
      key: 'dalam_kewenangan',
      label: `Kasus dalam kewenangan Sudin ${me?.sudin_nama ?? ''}`.trim()
    }
  ];

  const label =
    keputusan === 'perlu_kelengkapan'
      ? 'Tandai perlu kelengkapan'
      : keputusan === 'tidak_layak'
        ? 'Nyatakan tidak layak'
        : 'Teruskan ke pemeriksaan';

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader d={d} title='Verifikasi awal kasus' back={BACK} />
      <DetailLayout
        main={
          <>
            <LaporanCard d={d} />
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Daftar periksa verifikasi</CardTitle>
              <div className='flex flex-col gap-3'>
                {items.map((it) => (
                  <TrCheckbox
                    key={it.key}
                    checked={cek[it.key]}
                    onChange={(v) => setCek((c) => ({ ...c, [it.key]: v }))}
                    label={<span className='text-ink text-[13px]'>{it.label}</span>}
                  />
                ))}
              </div>
              <div className='border-line flex flex-col gap-4 border-t pt-4'>
                <Field label='Keputusan verifikasi awal' error={err.keputusan}>
                  <Segmented
                    value={keputusan}
                    invalid={!!err.keputusan}
                    onChange={setKeputusan}
                    options={[
                      { value: 'layak', label: 'Layak diproses' },
                      { value: 'perlu_kelengkapan', label: 'Perlu kelengkapan' },
                      { value: 'tidak_layak', label: 'Tidak layak' }
                    ]}
                  />
                </Field>
                {keputusan && keputusan !== 'layak' && (
                  <Field
                    label={keputusan === 'tidak_layak' ? 'Alasan tidak layak' : 'Daftar kekurangan'}
                    required
                    error={err.catatan}
                  >
                    <TrTextarea
                      rows={3}
                      maxLength={2000}
                      value={catatan}
                      invalid={!!err.catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                    />
                  </Field>
                )}
                {keputusan === 'layak' && (
                  <Field label='Catatan (opsional)'>
                    <TrTextarea
                      rows={2}
                      maxLength={2000}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                    />
                  </Field>
                )}
                {keputusan === 'perlu_kelengkapan' && (
                  <Field
                    label='Batas waktu kelengkapan'
                    hint={sisaHariKerja(batas, libur)}
                    className='sm:w-[260px]'
                  >
                    <DateInput value={batas} min={hariIni()} onChange={setBatas} />
                  </Field>
                )}
              </div>
              <div className='flex justify-end'>
                <TrButton
                  variant={keputusan === 'tidak_layak' ? 'danger' : 'primary'}
                  loading={m.isPending && !confirm}
                  loadingText='Mengirim…'
                  icon={<Lu.Send className='size-4' />}
                  onClick={submit}
                >
                  {label}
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
                  label: 'Pelapor',
                  value: d.pelapor?.nama
                },
                {
                  label: 'Tenggat verifikasi',
                  value: d.tenggat ? `${tgl(d.tenggat)} · ${sisaHariKerja(d.tenggat, libur)}` : ''
                }
              ]}
            />
            <ProgresDisiplin d={d} peran='staf' />
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Nyatakan kasus tidak layak?'
        items={[
          { label: 'Kasus', value: [d.nomor, d.pendidik?.nama].filter(Boolean).join(' · ') },
          { label: 'Alasan', value: catatan }
        ]}
        consequence='Kasus dicatat sebagai Tidak Dilanjutkan. Keputusan ini tidak dapat dibatalkan.'
        confirmLabel='Ya, nyatakan tidak layak'
        loadingText='Menyimpan…'
        danger
        loading={m.isPending}
        onConfirm={() => m.mutate(undefined)}
      />
    </div>
  );
}

/* ================================================================ DS4 */

function waktuLokal(iso?: string | null) {
  if (!iso) return '';
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`;
}

export function PemeriksaanScreen({
  d,
  onRekomendasi
}: {
  d: Disiplin;
  onRekomendasi?: () => void;
}) {
  const { data: libur } = useQuery(hariLiburQuery());
  const [nomor, setNomor] = React.useState(d.pemeriksaan?.nomor_surat_panggilan ?? '');
  const [waktu, setWaktu] = React.useState(waktuLokal(d.pemeriksaan?.waktu_pemeriksaan));
  const [ringkasan, setRingkasan] = React.useState(d.pemeriksaan?.ringkasan_pemeriksaan ?? '');
  const [bap, setBap] = React.useState<File | null>(null);
  const [tanggapan, setTanggapan] = React.useState<File | null>(null);
  const [bukti, setBukti] = React.useState<File | null>(null);
  const [err, setErr] = React.useState<{ nomor?: string; waktu?: string }>({});

  const ada = (j: string) => berkasJenis(d, j);
  const m = useKasusMutation(
    d,
    () =>
      simpanPemeriksaan(d.id, {
        nomor_surat_panggilan: nomor.trim(),
        waktu_pemeriksaan: waktu,
        ringkasan_pemeriksaan: ringkasan.trim(),
        bap,
        tanggapan_pegawai: tanggapan,
        bukti_tambahan: bukti
      }),
    'Hasil pemeriksaan tersimpan',
    () => {
      setBap(null);
      setTanggapan(null);
      setBukti(null);
    }
  );

  const submit = () => {
    const e: typeof err = {};
    if (!nomor.trim()) e.nomor = 'Isi nomor surat panggilan.';
    if (!waktu) e.waktu = 'Isi tanggal dan jam pemeriksaan.';
    setErr(e);
    if (!Object.keys(e).length) m.mutate(undefined);
  };

  const siap =
    ada('bap').length > 0 &&
    ada('tanggapan_pegawai').length > 0 &&
    !!d.pemeriksaan?.ringkasan_pemeriksaan;

  const hasilRow = (
    jenis: 'bap' | 'tanggapan_pegawai' | 'bukti_tambahan',
    title: string,
    hint: string,
    file: File | null,
    set: (f: File | null) => void
  ) => (
    <>
      {ada(jenis).map((b) => (
        <BerkasItem key={b.id} berkas={b} title={title} />
      ))}
      <UploadRow
        title={ada(jenis).length ? `${title} (tambahan)` : title}
        hint={hint}
        file={file}
        onChange={set}
      />
    </>
  );

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader d={d} title='Pemanggilan & pemeriksaan' back={BACK} />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Surat panggilan</CardTitle>
              <div className='grid gap-4 sm:grid-cols-2'>
                <Field label='Nomor surat' required error={err.nomor}>
                  <TrInput
                    value={nomor}
                    maxLength={100}
                    invalid={!!err.nomor}
                    onChange={(e) => setNomor(e.target.value)}
                  />
                </Field>
                <Field label='Tanggal pemeriksaan' required error={err.waktu} hint='WIB'>
                  <DateInput
                    type='datetime-local'
                    value={waktu}
                    invalid={!!err.waktu}
                    onChange={setWaktu}
                  />
                </Field>
              </div>
              <Callout
                tone='info'
                icon={<Lu.Send className='size-[18px]' />}
                title='Pemanggilan dan BAP dilakukan di luar sistem'
              >
                Serahkan surat dan tanda tangani BAP bersama pegawai, lalu unggah hasilnya di sini.
              </Callout>
            </Panel>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Hasil pemeriksaan</CardTitle>
              {hasilRow(
                'bap',
                'Berita Acara Pemeriksaan (BAP) bertanda tangan',
                'PDF, JPG, PNG, maks. 10 MB',
                bap,
                setBap
              )}
              {hasilRow(
                'tanggapan_pegawai',
                'Tanggapan tertulis pegawai',
                'Wajib sebelum rekomendasi. Bila pegawai menolak, unggah berita acara penolakan · PDF, JPG, PNG, maks. 10 MB',
                tanggapan,
                setTanggapan
              )}
              {hasilRow(
                'bukti_tambahan',
                'Bukti tambahan',
                'Opsional · diserahkan pegawai saat klarifikasi',
                bukti,
                setBukti
              )}
              <Field label='Ringkasan hasil pemeriksaan' required hint='Wajib sebelum rekomendasi'>
                <TrTextarea
                  rows={3}
                  maxLength={5000}
                  value={ringkasan}
                  onChange={(e) => setRingkasan(e.target.value)}
                />
              </Field>
              <div className='flex flex-wrap justify-end gap-3'>
                {siap && onRekomendasi && (
                  <TrButton variant='secondary' onClick={onRekomendasi}>
                    Lanjut ke rekomendasi
                    <Lu.ChevronRight className='size-4' />
                  </TrButton>
                )}
                <TrButton
                  loading={m.isPending}
                  loadingText='Menyimpan…'
                  icon={<Lu.Save className='size-4' />}
                  onClick={submit}
                >
                  Simpan hasil pemeriksaan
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
                  label: 'Tenggat pemeriksaan',
                  value: d.tenggat ? `${tgl(d.tenggat)} · ${sisaHariKerja(d.tenggat, libur)}` : ''
                }
              ]}
            />
            <ProgresDisiplin d={d} peran='staf' />
          </>
        }
      />
    </div>
  );
}

/* ================================================================ DS5 */

export function RekomendasiScreen({ d, onKembali }: { d: Disiplin; onKembali: () => void }) {
  const r = d.rekomendasi;
  const [fakta, setFakta] = React.useState(
    r?.ringkasan_fakta ?? d.pemeriksaan?.ringkasan_pemeriksaan ?? ''
  );
  const [dasar, setDasar] = React.useState(r?.dasar_hukum ?? '');
  const [terbukti, setTerbukti] = React.useState(r?.dugaan_terbukti ?? '');
  const [tingkat, setTingkat] = React.useState<Tingkat | undefined>(r?.tingkat);
  const [jenis, setJenis] = React.useState(r?.jenis_hukuman ?? '');
  const [justifikasi, setJustifikasi] = React.useState(r?.justifikasi ?? '');
  const [err, setErr] = React.useState<Record<string, string>>({});
  const [confirm, setConfirm] = React.useState(false);

  const m = useKasusMutation(
    d,
    () =>
      ajukanRekomendasi(d.id, {
        ringkasan_fakta: fakta.trim(),
        dugaan_terbukti: terbukti.trim(),
        dasar_hukum: dasar.trim(),
        tingkat: tingkat!,
        jenis_hukuman: jenis,
        justifikasi: justifikasi.trim()
      }),
    'Rekomendasi diajukan ke pimpinan',
    () => setConfirm(false)
  );

  const submit = () => {
    const e: Record<string, string> = {};
    if (!fakta.trim()) e.fakta = 'Tulis ringkasan fakta.';
    if (!dasar.trim()) e.dasar = 'Tulis ketentuan yang dirujuk.';
    if (!terbukti.trim()) e.terbukti = 'Tulis dugaan yang terbukti.';
    if (!tingkat) e.tingkat = 'Pilih tingkat hukuman.';
    if (!jenis) e.jenis = 'Pilih jenis hukuman.';
    if (!justifikasi.trim()) e.justifikasi = 'Tulis justifikasi.';
    setErr(e);
    if (!Object.keys(e).length) setConfirm(true);
  };

  const pendukung: { label: string; sub: string; url?: string }[] = (() => {
    const awal = berkasJenis(d, 'bukti_awal', 'bukti_pendukung', 'kelengkapan');
    const bap = berkasJenis(d, 'bap').at(-1);
    const tgp = berkasJenis(d, 'tanggapan_pegawai').at(-1);
    return [
      {
        label: 'Laporan & bukti awal',
        sub: `${awal.length} file · ${tgl(d.created_at)}`,
        url: awal[0]?.url
      },
      { label: 'Surat panggilan', sub: d.pemeriksaan?.nomor_surat_panggilan ?? '—' },
      { label: 'BAP bertanda tangan', sub: bap ? tgl(bap.created_at) : 'Belum ada', url: bap?.url },
      {
        label: 'Tanggapan tertulis pegawai',
        sub: tgp ? tgl(tgp.created_at) : 'Belum ada',
        url: tgp?.url
      }
    ];
  })();
  const lengkap = pendukung.filter((p) => p.sub !== 'Belum ada').length;

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader d={d} title='Rekomendasi hukuman' back={BACK} />
      <DetailLayout
        main={
          <>
            {d.keputusan_pimpinan?.keputusan === 'kembalikan' && (
              <Callout tone='warning' title='Dikembalikan pimpinan untuk telaah'>
                {d.keputusan_pimpinan.catatan}
              </Callout>
            )}
            <Panel className='flex flex-col gap-4'>
              <CardTitle
                action={
                  <TrButton
                    variant='ghost'
                    size='sm'
                    icon={<Lu.ArrowLeft className='size-4' />}
                    onClick={onKembali}
                  >
                    Ubah hasil pemeriksaan
                  </TrButton>
                }
              >
                Ringkasan fakta
              </CardTitle>
              <Field error={err.fakta}>
                <TrTextarea
                  rows={5}
                  maxLength={5000}
                  value={fakta}
                  invalid={!!err.fakta}
                  onChange={(e) => setFakta(e.target.value)}
                />
              </Field>
            </Panel>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Ketentuan yang dirujuk</CardTitle>
              <Field label='Dasar hukum' required error={err.dasar}>
                <TrInput
                  value={dasar}
                  maxLength={500}
                  placeholder='PP 94/2021 tentang Disiplin PNS — ketentuan kehadiran'
                  invalid={!!err.dasar}
                  onChange={(e) => setDasar(e.target.value)}
                />
              </Field>
              <Field label='Dugaan terbukti' required error={err.terbukti}>
                <TrInput
                  value={terbukti}
                  maxLength={500}
                  invalid={!!err.terbukti}
                  onChange={(e) => setTerbukti(e.target.value)}
                />
              </Field>
            </Panel>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Rekomendasi tingkat hukuman</CardTitle>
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
                  disabled={!tingkat}
                  invalid={!!err.jenis}
                  onChange={(e) => setJenis(e.target.value)}
                >
                  <option value=''>{tingkat ? 'Pilih jenis hukuman' : 'Pilih tingkat dulu'}</option>
                  {hukumanByTingkat(tingkat).map((h) => (
                    <option key={h.value} value={h.value}>
                      {h.label}
                    </option>
                  ))}
                </TrSelect>
              </Field>
              <Field label='Justifikasi' required error={err.justifikasi}>
                <TrTextarea
                  rows={3}
                  maxLength={5000}
                  value={justifikasi}
                  invalid={!!err.justifikasi}
                  onChange={(e) => setJustifikasi(e.target.value)}
                />
              </Field>
              <div className='flex justify-end'>
                <TrButton icon={<Lu.Send className='size-4' />} onClick={submit}>
                  Ajukan ke pimpinan
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <Panel className='flex flex-col gap-4 p-5'>
              <CardTitle
                action={
                  <Pill tone='ok' icon={<Lu.CircleCheck className='size-3.5' />}>
                    {lengkap}/4 lengkap
                  </Pill>
                }
              >
                Dokumen pendukung
              </CardTitle>
              <ul className='flex flex-col gap-3'>
                {pendukung.map((p) => (
                  <li key={p.label} className='flex items-center gap-2.5'>
                    <Lu.FileText className='text-ink-2 size-4 shrink-0' />
                    <div className='flex min-w-0 flex-1 flex-col leading-[1.4]'>
                      <span className='text-ink text-[13px] font-medium'>{p.label}</span>
                      <span className='text-ink-2 text-xs'>{p.sub}</span>
                    </div>
                    {p.url && <LihatButton url={p.url} iconOnly />}
                  </li>
                ))}
              </ul>
            </Panel>
            <ProgresDisiplin d={d} peran='staf' />
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Ajukan rekomendasi ke pimpinan?'
        items={[
          { label: 'Pegawai', value: [d.pendidik?.nama, d.nomor].filter(Boolean).join(' · ') },
          { label: 'Tingkat hukuman', value: tingkatLabel(tingkat) },
          {
            label: 'Jenis hukuman',
            value: hukumanByTingkat(tingkat).find((h) => h.value === jenis)?.label
          },
          { label: 'Dasar', value: dasar }
        ]}
        consequence='Kasus berpindah ke meja pimpinan untuk ditetapkan. Rekomendasi tidak dapat diubah kecuali dikembalikan pimpinan.'
        confirmLabel='Ya, ajukan'
        loadingText='Mengirim…'
        loading={m.isPending}
        onConfirm={() => m.mutate(undefined)}
      />
    </div>
  );
}

/* ================================================================ DS7 */

export function TindakLanjutScreen({ d }: { d: Disiplin }) {
  const h = d.hukuman;
  const tl = d.tindak_lanjut;
  const tercatat = d.status !== 'sanksi_ditetapkan';
  const selesai = d.status === 'selesai';
  const pns = d.pendidik?.status_kepegawaian === 'PNS';

  // Keputusan final
  const [nomor, setNomor] = React.useState('');
  const [tanggal, setTanggal] = React.useState(hariIni());
  const [mulai, setMulai] = React.useState('');
  const [salinan, setSalinan] = React.useState<File | null>(null);
  const [errK, setErrK] = React.useState<Record<string, string>>({});
  const bermasa = hukumanBermasa(h?.jenis_hukuman);

  // Tindak lanjut
  const [diterima, setDiterima] = React.useState(tl?.tanggal_diterima_pegawai ?? '');
  const [bukti, setBukti] = React.useState<File | null>(null);
  const [idis, setIdis] = React.useState(tl?.dicatat_idis ?? false);
  const [upaya, setUpaya] = React.useState<'tidak_ada' | 'ada' | undefined>(
    tl?.upaya_administratif || undefined
  );
  const [catatanUpaya, setCatatanUpaya] = React.useState(tl?.catatan_upaya ?? '');
  const [laporanBaru, setLaporanBaru] = React.useState<File | null>(null);
  const [catatanLaporan, setCatatanLaporan] = React.useState('');
  const [errLaporan, setErrLaporan] = React.useState<string>();
  const [confirm, setConfirm] = React.useState<'catat' | 'tutup' | null>(null);

  const catat = useKasusMutation(
    d,
    () =>
      catatKeputusan(d.id, {
        nomor_keputusan: nomor.trim(),
        tanggal_keputusan: tanggal,
        masa_mulai: bermasa ? mulai : undefined,
        salinan_keputusan: salinan!
      }),
    'Keputusan final dicatat',
    () => setConfirm(null)
  );
  const simpan = useKasusMutation(
    d,
    async () => {
      const res = await simpanTindakLanjut(d.id, {
        tanggal_diterima_pegawai: diterima || undefined,
        bukti_penyampaian: bukti,
        dicatat_idis: pns ? idis : undefined,
        upaya_administratif: upaya,
        catatan_upaya: catatanUpaya.trim()
      });
      return laporanBaru
        ? kirimLaporanPelaksanaan(d.id, { catatan: catatanLaporan.trim(), berkas: laporanBaru })
        : res;
    },
    'Tindak lanjut tersimpan',
    () => {
      setBukti(null);
      setLaporanBaru(null);
    }
  );
  const tutup = useKasusMutation(
    d,
    () => tutupKasus(d.id),
    'Kasus ditutup',
    () => setConfirm(null)
  );

  const submitCatat = () => {
    const e: Record<string, string> = {};
    if (!nomor.trim()) e.nomor = 'Isi nomor keputusan.';
    if (!tanggal) e.tanggal = 'Isi tanggal keputusan.';
    if (bermasa && !mulai) e.mulai = 'Isi tanggal mulai masa hukuman.';
    else if (bermasa && mulai < tanggal)
      e.mulai = 'Masa hukuman tidak boleh mulai sebelum tanggal keputusan.';
    if (!salinan) e.salinan = 'Unggah salinan keputusan.';
    setErrK(e);
    if (!Object.keys(e).length) setConfirm('catat');
  };

  const penyampaian = berkasJenis(d, 'bukti_penyampaian');
  const laporan = berkasJenis(d, 'laporan_pelaksanaan');
  const salinanAda = berkasJenis(d, 'salinan_keputusan');
  const syarat =
    penyampaian.length > 0 &&
    laporan.length > 0 &&
    !!tl?.upaya_administratif &&
    (tl.upaya_administratif !== 'ada' || !!tl.catatan_upaya) &&
    (!pns || tl.dicatat_idis);
  const kurang: string[] = [];
  if (!penyampaian.length) kurang.push('bukti penyampaian');
  if (pns && !tl?.dicatat_idis) kurang.push("pencatatan I'DIS");
  if (!laporan.length) kurang.push('laporan pelaksanaan');
  if (!tl?.upaya_administratif) kurang.push('upaya administratif');

  const jenisLabel = h ? `${tingkatLabel(h.tingkat)} · ${h.jenis_hukuman_label}` : '';
  const dirty =
    !!bukti ||
    !!laporanBaru ||
    diterima !== (tl?.tanggal_diterima_pegawai ?? '') ||
    idis !== (tl?.dicatat_idis ?? false) ||
    (upaya ?? '') !== (tl?.upaya_administratif ?? '') ||
    catatanUpaya !== (tl?.catatan_upaya ?? '');

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader d={d} title='Catat keputusan & tutup kasus' back={BACK} />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Keputusan final</CardTitle>
              {tercatat ? (
                <div className='grid gap-4 sm:grid-cols-2'>
                  <Info label='Nomor keputusan' value={h?.nomor_keputusan} />
                  <Info label='Tanggal keputusan' value={tgl(h?.tanggal_keputusan)} />
                  <Info label='Jenis hukuman' value={jenisLabel} className='sm:col-span-2' />
                </div>
              ) : (
                <>
                  <div className='grid gap-4 sm:grid-cols-2'>
                    <Field label='Nomor keputusan' required error={errK.nomor}>
                      <TrInput
                        value={nomor}
                        maxLength={100}
                        invalid={!!errK.nomor}
                        onChange={(e) => setNomor(e.target.value)}
                      />
                    </Field>
                    <Field label='Tanggal keputusan' required error={errK.tanggal}>
                      <DateInput value={tanggal} invalid={!!errK.tanggal} onChange={setTanggal} />
                    </Field>
                  </div>
                  <Field label='Jenis hukuman' required hint='Sesuai keputusan pimpinan'>
                    <TrSelect value='x' disabled>
                      <option value='x'>{jenisLabel}</option>
                    </TrSelect>
                  </Field>
                  {bermasa && (
                    <Field
                      label='Masa hukuman mulai'
                      required
                      error={errK.mulai}
                      hint='Tanggal selesai dihitung otomatis'
                      className='sm:w-[260px]'
                    >
                      <DateInput
                        value={mulai}
                        min={tanggal}
                        invalid={!!errK.mulai}
                        onChange={setMulai}
                      />
                    </Field>
                  )}
                  <Field error={errK.salinan}>
                    <UploadRow
                      title='Salinan keputusan'
                      file={salinan}
                      onChange={setSalinan}
                      invalid={!!errK.salinan}
                    />
                  </Field>
                </>
              )}
              {tercatat && (
                <>
                  {salinanAda.map((b) => (
                    <BerkasItem key={b.id} berkas={b} title={LABEL_BERKAS.salinan_keputusan} />
                  ))}
                  {penyampaian.map((b) => (
                    <FileRow
                      key={b.id}
                      className='bg-st-selesai-bg border-transparent'
                      name='Bukti penyampaian keputusan kepada pegawai'
                      meta={`${b.nama_asli}${tl?.tanggal_diterima_pegawai ? ` · Diterima pegawai ${tgl(tl.tanggal_diterima_pegawai)}` : ''}`}
                      action={<LihatButton url={b.url} />}
                    />
                  ))}
                  {!selesai && (
                    <>
                      <UploadRow
                        title={
                          penyampaian.length
                            ? 'Ganti bukti penyampaian'
                            : 'Bukti penyampaian keputusan kepada pegawai'
                        }
                        hint='Tanda terima bertanda tangan pegawai. Bila pegawai menolak, unggah berita acara penolakan · PDF, JPG, PNG, maks. 10 MB'
                        file={bukti}
                        onChange={setBukti}
                      />
                      <Field label='Tanggal diterima pegawai' className='sm:w-[260px]'>
                        <DateInput value={diterima} max={hariIni()} onChange={setDiterima} />
                      </Field>
                    </>
                  )}
                </>
              )}
              {!tercatat && (
                <div className='flex justify-end'>
                  <TrButton icon={<Lu.Save className='size-4' />} onClick={submitCatat}>
                    Catat keputusan final
                  </TrButton>
                </div>
              )}
            </Panel>

            {tercatat && (
              <>
                {pns && (
                  <Panel className='flex flex-col gap-4'>
                    <CardTitle action={<Pill tone='info'>Di luar sistem</Pill>}>
                      Pencatatan di I&apos;DIS BKN
                    </CardTitle>
                    <p className='text-ink-2 text-[13px]'>
                      Khusus PNS. Catat hukuman di aplikasi I&apos;DIS BKN, lalu tandai di sini.
                    </p>
                    <div className='bg-sunken flex items-center gap-3 rounded-[12px] px-4 py-3'>
                      <div className='flex-1'>
                        <TrCheckbox
                          checked={idis}
                          disabled={selesai}
                          onChange={setIdis}
                          label={
                            <span className='flex flex-col'>
                              <span className='text-ink text-[13px] font-medium'>
                                Hukuman dicatat di I&apos;DIS BKN
                              </span>
                              {tl?.dicatat_idis && (
                                <span className='text-ink-2 text-xs'>
                                  Ditandai {tl.idis_oleh?.nama} · {tglJam(tl.idis_at)}
                                </span>
                              )}
                            </span>
                          }
                        />
                      </div>
                      {tl?.dicatat_idis && (
                        <Pill tone='ok' icon={<Lu.CircleCheck className='size-3.5' />}>
                          Sudah dicatat
                        </Pill>
                      )}
                    </div>
                  </Panel>
                )}

                <Panel className='flex flex-col gap-4'>
                  <CardTitle
                    action={
                      laporan.length > 0 ? (
                        <Pill tone='ok' icon={<Lu.CircleCheck className='size-3.5' />}>
                          Diterima
                        </Pill>
                      ) : (
                        <Pill>Belum diunggah</Pill>
                      )
                    }
                  >
                    Laporan pelaksanaan
                  </CardTitle>
                  {laporan.length ? (
                    laporan.map((b) => (
                      <BerkasItem
                        key={b.id}
                        berkas={b}
                        title={LABEL_BERKAS.laporan_pelaksanaan}
                        meta={`${b.nama_asli} · ${tgl(b.created_at)}`}
                      />
                    ))
                  ) : (
                    <>
                      <UploadRow
                        title={LABEL_BERKAS.laporan_pelaksanaan}
                        hint={`Bukti keputusan sudah disampaikan dan dijalankan di sekolah${d.tenggat ? ` · tenggat ${tgl(d.tenggat)}` : ''} · PDF, JPG, PNG, maks. 10 MB`}
                        file={laporanBaru}
                        onChange={setLaporanBaru}
                      />
                      {laporanBaru && (
                        <Field label='Catatan pelaksanaan' required error={errLaporan}>
                          <TrTextarea
                            rows={2}
                            maxLength={2000}
                            value={catatanLaporan}
                            invalid={!!errLaporan}
                            onChange={(e) => {
                              setCatatanLaporan(e.target.value);
                              setErrLaporan(undefined);
                            }}
                          />
                        </Field>
                      )}
                    </>
                  )}
                  {d.catatan_pelaksanaan && (
                    <p className='text-ink text-[13px] leading-[1.6]'>{d.catatan_pelaksanaan}</p>
                  )}
                  <Field label='Upaya administratif oleh pegawai'>
                    <Segmented
                      value={upaya}
                      onChange={(v) => !selesai && setUpaya(v)}
                      options={[
                        { value: 'tidak_ada', label: 'Tidak ada' },
                        { value: 'ada', label: 'Ada' }
                      ]}
                    />
                  </Field>
                  {upaya === 'ada' && (
                    <Field label='Catatan upaya administratif' required>
                      <TrTextarea
                        rows={2}
                        maxLength={2000}
                        disabled={selesai}
                        value={catatanUpaya}
                        onChange={(e) => setCatatanUpaya(e.target.value)}
                      />
                    </Field>
                  )}
                  {!selesai && (
                    <div className='flex justify-end'>
                      <TrButton
                        variant='secondary'
                        disabled={!dirty}
                        loading={simpan.isPending}
                        loadingText='Menyimpan…'
                        icon={<Lu.Save className='size-4' />}
                        onClick={() => {
                          if (laporanBaru && !catatanLaporan.trim())
                            return setErrLaporan('Tulis catatan pelaksanaan.');
                          simpan.mutate(undefined);
                        }}
                      >
                        Simpan tindak lanjut
                      </TrButton>
                    </div>
                  )}
                  {selesai ? (
                    <Callout tone='success' title='Kasus ditutup'>
                      Ditutup {tglJam(tl?.ditutup_at)}. Berkas kasus diarsipkan.
                    </Callout>
                  ) : syarat && !dirty ? (
                    <Callout tone='success' title='Semua tindak lanjut selesai'>
                      Tutup kasus untuk mengarsipkan berkas.
                    </Callout>
                  ) : (
                    <Callout tone='neutral' title='Belum bisa ditutup'>
                      {dirty
                        ? 'Simpan perubahan tindak lanjut terlebih dahulu.'
                        : `Lengkapi: ${kurang.join(', ')}.`}
                    </Callout>
                  )}
                  {!selesai && (
                    <div className='flex justify-end'>
                      <TrButton
                        disabled={!syarat || dirty}
                        icon={<Lu.Archive className='size-4' />}
                        onClick={() => setConfirm('tutup')}
                      >
                        Tutup kasus
                      </TrButton>
                    </div>
                  )}
                </Panel>
              </>
            )}
          </>
        }
        aside={
          <>
            {tercatat ? (
              <SummaryPanel
                title='Tenggat & pengingat'
                items={[
                  {
                    label: 'Masa hukuman',
                    value: h?.masa_mulai
                      ? `${tgl(h.masa_mulai)} – ${tgl(h.masa_selesai)}`
                      : 'Tidak bermasa'
                  },
                  {
                    label: 'Upaya administratif',
                    value:
                      tl?.upaya_administratif === 'ada'
                        ? 'Ada'
                        : tl?.upaya_administratif === 'tidak_ada'
                          ? 'Tidak ada'
                          : 'Belum dicatat'
                  },
                  {
                    label: selesai ? 'Ditutup' : 'Tenggat laporan pelaksanaan',
                    value: selesai ? tglJam(tl?.ditutup_at) : d.tenggat ? tgl(d.tenggat) : ''
                  }
                ]}
              />
            ) : (
              <RingkasanPegawai
                d={d}
                extra={[
                  {
                    label: 'Ditetapkan pimpinan',
                    value: d.keputusan_pimpinan?.at
                      ? `${d.keputusan_pimpinan.oleh?.nama ?? ''} · ${tgl(d.keputusan_pimpinan.at)}`
                      : ''
                  },
                  { label: 'Tenggat pencatatan', value: d.tenggat ? tgl(d.tenggat) : '' }
                ]}
              />
            )}
            <ProgresDisiplin d={d} peran='staf' />
          </>
        }
      />
      <ConfirmDialog
        open={confirm === 'catat'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title='Catat keputusan final?'
        items={[
          { label: 'Pegawai', value: [d.pendidik?.nama, d.nomor].filter(Boolean).join(' · ') },
          { label: 'Nomor keputusan', value: `${nomor} · ${tgl(tanggal)}` },
          { label: 'Jenis hukuman', value: jenisLabel },
          ...(bermasa ? [{ label: 'Masa hukuman mulai', value: tgl(mulai) }] : [])
        ]}
        consequence='Setelah ini unggah bukti penyampaian dan laporan pelaksanaan. Keputusan final tidak dapat diubah.'
        confirmLabel='Ya, catat keputusan'
        loading={catat.isPending}
        onConfirm={() => catat.mutate(undefined)}
      />
      <ConfirmDialog
        open={confirm === 'tutup'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title='Tutup kasus?'
        items={[
          { label: 'Kasus', value: [d.nomor, d.pendidik?.nama].filter(Boolean).join(' · ') },
          { label: 'Hukuman', value: jenisLabel },
          ...(h?.masa_mulai
            ? [{ label: 'Masa hukuman', value: rentang(h.masa_mulai, h.masa_selesai) }]
            : [])
        ]}
        consequence='Kasus dicatat Selesai dan berkas diarsipkan. Kasus yang ditutup tidak dapat dibuka kembali.'
        confirmLabel='Ya, tutup kasus'
        loading={tutup.isPending}
        onConfirm={() => tutup.mutate(undefined)}
      />
    </div>
  );
}

export function Info({
  label,
  value,
  className
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-0.5 leading-[1.4] ${className ?? ''}`}>
      <p className='text-ink-2 text-xs'>{label}</p>
      <div className='text-ink text-sm font-medium'>{value || '—'}</div>
    </div>
  );
}
