'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { parseAsString, useQueryState } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import { Badge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  ErrorState,
  Field,
  PageTitle,
  Panel,
  PanelTitle,
  SkeletonRows,
  SummaryPanel,
  TrButton,
  TrInput,
  TrSelect,
  controlCls
} from '@/components/teralur/ui';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  acuanJPQuery,
  anjabKeys,
  periodeListQuery,
  periodeQuery,
  sekolahListQuery
} from '../api/queries';
import { createPeriode, updatePeriode } from '../api/service';
import type { AcuanJP, Beban, DasarJP, Jenjang, Periode, PeriodePayload } from '../api/types';
import { JENJANG, StafProgres, TINGKAT, isStaf, kelas } from './shared';

interface BebanRow {
  key: string;
  mapel: string;
  pilihan: boolean;
  jp: Record<number, string>;
}

interface FormState {
  tahun_ajaran: string;
  jenjang: Jenjang[];
  tanggal_buka: string;
  tanggal_tutup: string;
  acuan_peraturan: string;
  dasar_jp: DasarJP | '';
  jam_wajib: string;
  rasio_sd: string;
  rasio_smp: string;
  rasio_sma: string;
  batas_tmt_pensiun: string;
  beban: Record<Jenjang, BebanRow[]>;
}

const TAHUN_INI = new Date().getFullYear();
let seq = 0;
const rowKey = () => `r${++seq}`;

/** Tahun ajaran yang sedang berjalan (mulai Juli). */
function tahunDefault(): string {
  const now = new Date();
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}/${y + 1}`;
}

function nextTahun(ta: string): string {
  const y = Number(ta.slice(0, 4));
  return Number.isFinite(y) ? `${y + 1}/${y + 2}` : tahunDefault();
}

function bebanToRows(beban: Beban[] = []): Record<Jenjang, BebanRow[]> {
  const out: Record<Jenjang, BebanRow[]> = {
    SD: [],
    SMP: [],
    SMA: [],
    SMK: []
  };
  for (const b of beban) {
    const list = out[b.jenjang];
    if (!list) continue;
    let row = list.find((r) => r.mapel === b.mapel && r.pilihan === b.pilihan);
    if (!row) {
      row = { key: rowKey(), mapel: b.mapel, pilihan: b.pilihan, jp: {} };
      list.push(row);
    }
    row.jp[b.tingkat] = String(b.jp);
  }
  return out;
}

/** Beban JP resmi satu jenjang menurut dasar JP yang dipilih. */
const bebanResmi = (acuan: AcuanJP, jenjang: Jenjang, dasar: DasarJP): BebanRow[] =>
  bebanToRows(
    acuan.beban
      .filter((b) => b.jenjang === jenjang)
      .map((b) => ({ ...b, jp: dasar === 'total' ? b.jp_total : b.jp_intrakurikuler }))
  )[jenjang];

const samaBeban = (a: BebanRow[], b: BebanRow[]) => {
  const isi = (rows: BebanRow[]) => JSON.stringify(rows.map((r) => [r.mapel, r.pilihan, r.jp]));
  return isi(a) === isi(b);
};

function fromPeriode(p: Periode | undefined, copy: boolean): FormState {
  if (!p)
    return {
      tahun_ajaran: tahunDefault(),
      jenjang: ['SD', 'SMP', 'SMA', 'SMK'],
      tanggal_buka: '',
      tanggal_tutup: '',
      acuan_peraturan: '',
      dasar_jp: '',
      jam_wajib: '24',
      rasio_sd: '28',
      rasio_smp: '32',
      rasio_sma: '36',
      batas_tmt_pensiun: '',
      beban: bebanToRows()
    };
  return {
    tahun_ajaran: copy ? nextTahun(p.tahun_ajaran) : p.tahun_ajaran,
    jenjang: p.jenjang,
    tanggal_buka: copy ? '' : p.tanggal_buka,
    tanggal_tutup: copy ? '' : p.tanggal_tutup,
    acuan_peraturan: p.acuan_peraturan,
    dasar_jp: p.dasar_jp,
    jam_wajib: String(p.jam_wajib),
    rasio_sd: String(p.rasio_sd),
    rasio_smp: String(p.rasio_smp),
    rasio_sma: String(p.rasio_sma),
    batas_tmt_pensiun: copy ? '' : p.batas_tmt_pensiun,
    beban: bebanToRows(p.beban)
  };
}

type Errors = Partial<Record<keyof FormState | 'beban_form', string>>;

function validate(f: FormState): Errors {
  const e: Errors = {};
  if (!/^\d{4}\/\d{4}$/.test(f.tahun_ajaran)) e.tahun_ajaran = 'Pilih tahun ajaran.';
  if (f.jenjang.length === 0) e.jenjang = 'Pilih minimal satu jenjang.';
  if (!f.tanggal_buka) e.tanggal_buka = 'Isi tanggal buka pembaruan.';
  if (!f.tanggal_tutup) e.tanggal_tutup = 'Isi tanggal tutup pembaruan.';
  else if (f.tanggal_buka && f.tanggal_tutup < f.tanggal_buka)
    e.tanggal_tutup = 'Tanggal tutup harus setelah tanggal buka.';
  const num = (v: string, min: number, max: number) => {
    const n = Number(v);
    return v !== '' && Number.isInteger(n) && n >= min && n <= max;
  };
  if (!f.acuan_peraturan.trim()) e.acuan_peraturan = 'Isi acuan peraturan.';
  if (!f.dasar_jp) e.dasar_jp = 'Pilih dasar JP.';
  if (!num(f.jam_wajib, 1, 60)) e.jam_wajib = 'Isi 1–60 JP.';
  if (!num(f.rasio_sd, 1, 100)) e.rasio_sd = 'Isi 1–100 siswa.';
  if (!num(f.rasio_smp, 1, 100)) e.rasio_smp = 'Isi 1–100 siswa.';
  if (!num(f.rasio_sma, 1, 100)) e.rasio_sma = 'Isi 1–100 siswa.';
  if (!f.batas_tmt_pensiun) e.batas_tmt_pensiun = 'Isi batas TMT pensiun.';
  for (const j of f.jenjang) {
    const isian = new Set<string>();
    for (const r of f.beban[j]) {
      const m = r.mapel.trim().toLowerCase();
      if (!m && Object.values(r.jp).some((v) => v !== ''))
        e.beban_form = `Isi nama mapel di beban ${j}.`;
      // Mapel yang sama boleh dua baris (wajib di kelas X, pilihan di XI–XII), asal tingkatnya beda.
      for (const [t, v] of Object.entries(r.jp)) {
        if (v === '') continue;
        if (m && isian.has(`${m}|${t}`))
          e.beban_form = `JP ${r.mapel} ${kelas(Number(t))} terisi dua kali di beban ${j}.`;
        isian.add(`${m}|${t}`);
        if (!/^\d+(\.\d{1,2})?$/.test(v) || Number(v) > 40)
          e.beban_form = `JP ${r.mapel || ''} harus 0–40, paling banyak dua angka desimal.`;
      }
    }
  }
  return e;
}

function toPayload(f: FormState): PeriodePayload {
  const beban: Beban[] = [];
  for (const j of f.jenjang)
    for (const r of f.beban[j]) {
      if (!r.mapel.trim()) continue;
      for (const t of TINGKAT[j]) {
        const v = r.jp[t];
        if (v === undefined || v === '') continue;
        beban.push({
          jenjang: j,
          mapel: r.mapel.trim(),
          tingkat: t,
          jp: Number(v),
          pilihan: r.pilihan
        });
      }
    }
  return {
    tahun_ajaran: f.tahun_ajaran,
    jenjang: f.jenjang,
    tanggal_buka: f.tanggal_buka,
    tanggal_tutup: f.tanggal_tutup,
    acuan_peraturan: f.acuan_peraturan.trim(),
    dasar_jp: f.dasar_jp,
    jam_wajib: Number(f.jam_wajib),
    rasio_sd: Number(f.rasio_sd),
    rasio_smp: Number(f.rasio_smp),
    rasio_sma: Number(f.rasio_sma),
    batas_tmt_pensiun: f.batas_tmt_pensiun,
    beban
  };
}

/** Isian angka dengan satuan di kanan ("24 JP / minggu", "28 siswa"). */
function UnitInput({
  value,
  onChange,
  unit,
  invalid,
  disabled
}: {
  value: string;
  onChange: (v: string) => void;
  unit: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className='relative w-full'>
      <TrInput
        type='number'
        inputMode='numeric'
        value={value}
        invalid={invalid}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className='pr-28'
      />
      <span className='text-ink-2 pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm'>
        {unit}
      </span>
    </div>
  );
}

function DateInput({
  value,
  onChange,
  invalid,
  disabled,
  prefix,
  min
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  prefix?: string;
  min?: string;
}) {
  return (
    <div className='relative w-full'>
      <Lu.CalendarDays className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
      {prefix && (
        <span className='text-ink pointer-events-none absolute top-1/2 left-10 -translate-y-1/2 text-sm'>
          {prefix}
        </span>
      )}
      <TrInput
        type='date'
        value={value}
        min={min}
        invalid={invalid}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={prefix ? 'pl-[150px]' : 'pl-10'}
      />
    </div>
  );
}

export function PeriodeFormView() {
  const [id] = useQueryState('id', parseAsString);
  const { data: me } = useMe();
  const list = useQuery(periodeListQuery());
  const detail = useQuery({ ...periodeQuery(id ?? ''), enabled: !!id });
  const items = list.data?.data ?? [];
  // Periode lalu: periode tepat sebelum yang sedang diubah (atau terbaru saat membuat).
  const idx = id ? items.findIndex((p) => p.id === id) : -1;
  const lalu = id ? (idx >= 0 ? items[idx + 1] : undefined) : items[0];
  const laluDetail = useQuery({
    ...periodeQuery(lalu?.id ?? ''),
    enabled: !!lalu
  });

  const loading =
    list.isLoading || (!!id && detail.isLoading) || (!id && !!lalu && laluDetail.isLoading);
  const error = list.error || detail.error;

  const crumb =
    id && detail.data
      ? `Analisis Jabatan / Periode ${detail.data.tahun_ajaran}`
      : 'Analisis Jabatan / Periode baru';

  return (
    <TrPage crumb={crumb}>
      {error ? (
        <Panel>
          <ErrorState
            message={error instanceof ApiError ? error.message : undefined}
            onRetry={() => {
              void list.refetch();
              if (id) void detail.refetch();
            }}
          />
        </Panel>
      ) : loading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : (
        <PeriodeForm
          key={id ?? 'baru'}
          periode={id ? detail.data : undefined}
          template={id ? undefined : laluDetail.data}
          lalu={laluDetail.data}
          canEdit={isStaf(me?.role)}
        />
      )}
    </TrPage>
  );
}

function PeriodeForm({
  periode,
  template,
  lalu,
  canEdit
}: {
  periode?: Periode;
  template?: Periode;
  lalu?: Periode;
  canEdit: boolean;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() =>
    periode ? fromPeriode(periode, false) : fromPeriode(template, true)
  );
  const [errors, setErrors] = React.useState<Errors>({});
  const [tab, setTab] = React.useState<Jenjang | undefined>(undefined);
  const locked = !!periode?.terkunci || !canEdit;
  const jumlahSekolah = useQuery({
    ...sekolahListQuery({ periode_id: periode?.id, per_page: 1 }),
    enabled: !!periode
  });

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined, beban_form: undefined }));
  };

  const { data: acuan } = useQuery({ ...acuanJPQuery(), enabled: !locked });

  // Jenjang yang kosong atau masih persis sama dengan peraturan ikut dasar JP baru;
  // yang sudah disesuaikan Sudin tidak ditimpa.
  const pilihDasar = (dasar: DasarJP) => {
    setForm((f) => {
      const beban = { ...f.beban };
      if (acuan)
        for (const j of JENJANG)
          if (
            !beban[j].length ||
            (f.dasar_jp && samaBeban(beban[j], bebanResmi(acuan, j, f.dasar_jp)))
          )
            beban[j] = bebanResmi(acuan, j, dasar);
      return {
        ...f,
        dasar_jp: dasar,
        beban,
        acuan_peraturan: f.acuan_peraturan || acuan?.peraturan || ''
      };
    });
    setErrors((e) => ({
      ...e,
      dasar_jp: undefined,
      acuan_peraturan: undefined,
      beban_form: undefined
    }));
  };

  const save = useMutation({
    mutationFn: (body: PeriodePayload) =>
      periode ? updatePeriode(periode.id, body) : createPeriode(body),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: anjabKeys.periode() });
      toast.success('Parameter tersimpan', {
        description: `Periode ${p.tahun_ajaran}`
      });
      if (!periode) router.push(`/dashboard/anjab/periode/${p.id}/impor`);
    },
    onError: (e) => toast.error('Gagal menyimpan parameter', { description: e.message })
  });

  const submit = () => {
    const e = validate(form);
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      toast.error('Periksa isian yang ditandai');
      return;
    }
    save.mutate(toPayload(form));
  };

  const jenjangAktif =
    tab && form.jenjang.includes(tab)
      ? tab
      : form.jenjang.includes('SMP')
        ? 'SMP'
        : form.jenjang[0];
  const rows = jenjangAktif ? form.beban[jenjangAktif] : [];
  const tingkat = jenjangAktif ? TINGKAT[jenjangAktif] : [];
  const resmi =
    acuan && jenjangAktif && form.dasar_jp
      ? bebanResmi(acuan, jenjangAktif, form.dasar_jp)
      : undefined;
  const setRows = (next: BebanRow[]) => {
    if (!jenjangAktif) return;
    setForm((f) => ({ ...f, beban: { ...f.beban, [jenjangAktif]: next } }));
    setErrors((e) => ({ ...e, beban_form: undefined }));
  };

  const tahunOpsi = React.useMemo(() => {
    const y = TAHUN_INI;
    const out = [y - 1, y, y + 1, y + 2].map((t) => `${t}/${t + 1}`);
    if (!out.includes(form.tahun_ajaran)) out.unshift(form.tahun_ajaran);
    return out;
  }, [form.tahun_ajaran]);

  const sub = periode
    ? `Tahun ajaran ${periode.tahun_ajaran}${
        jumlahSekolah.data ? ` · ${jumlahSekolah.data.pagination.total} sekolah` : ''
      }`
    : template
      ? `Parameter disalin dari periode ${template.tahun_ajaran}. Periode ini baru dibuat setelah Anda menyimpannya.`
      : 'Periode ini baru dibuat setelah Anda menyimpannya.';

  const laluProgres = lalu?.progres;

  return (
    <>
      <PageTitle
        back={{
          href: periode ? `/dashboard/anjab?periode=${periode.id}` : '/dashboard/anjab',
          label: 'Kembali ke Analisis Jabatan'
        }}
        title={periode ? 'Atur periode & parameter Anjab' : 'Buat periode Anjab baru'}
        badge={
          periode?.terkunci ? (
            <Badge tone='selesai'>Pembaruan dibuka</Badge>
          ) : periode ? (
            <Badge tone='draf'>Draf</Badge>
          ) : (
            <Badge tone='draf'>Belum disimpan</Badge>
          )
        }
        description={sub}
        action={
          periode && !periode.terkunci && canEdit ? (
            <TrButton
              variant='ghost'
              icon={<Lu.FileUp className='size-4' />}
              onClick={() => router.push(`/dashboard/anjab/periode/${periode.id}/impor`)}
            >
              Impor data master
            </TrButton>
          ) : undefined
        }
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-5'>
              <PanelTitle>Periode pembaruan data</PanelTitle>
              <div className='grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2'>
                <Field
                  label='Tahun ajaran'
                  required
                  error={errors.tahun_ajaran}
                  hint={`Tahun yang dihitung kebutuhan gurunya. Sekarang berjalan ${tahunDefault()}.`}
                >
                  <TrSelect
                    value={form.tahun_ajaran}
                    disabled={locked || !!periode}
                    invalid={!!errors.tahun_ajaran}
                    onChange={(e) => set('tahun_ajaran', e.target.value)}
                  >
                    {tahunOpsi.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </TrSelect>
                </Field>
                <Field label='Jenjang yang dianalisis' error={errors.jenjang}>
                  <JenjangSelect
                    value={form.jenjang}
                    disabled={locked}
                    invalid={!!errors.jenjang}
                    onChange={(v) => set('jenjang', v)}
                  />
                </Field>
                <Field label='Tanggal buka pembaruan' required error={errors.tanggal_buka}>
                  <DateInput
                    value={form.tanggal_buka}
                    disabled={locked}
                    invalid={!!errors.tanggal_buka}
                    onChange={(v) => set('tanggal_buka', v)}
                  />
                </Field>
                <Field label='Tanggal tutup pembaruan' required error={errors.tanggal_tutup}>
                  <DateInput
                    value={form.tanggal_tutup}
                    min={form.tanggal_buka || undefined}
                    disabled={locked}
                    invalid={!!errors.tanggal_tutup}
                    onChange={(v) => set('tanggal_tutup', v)}
                  />
                </Field>
              </div>
            </Panel>

            <Panel className='flex flex-col gap-5'>
              <PanelTitle>Parameter perhitungan</PanelTitle>
              <div className='grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2'>
                <Field label='Acuan peraturan' required error={errors.acuan_peraturan}>
                  <TrInput
                    invalid={!!errors.acuan_peraturan}
                    value={form.acuan_peraturan}
                    maxLength={200}
                    disabled={locked}
                    placeholder='Permendikdasmen No. 13 Tahun 2025'
                    onChange={(e) => set('acuan_peraturan', e.target.value)}
                  />
                </Field>
                <Field
                  label='Dasar JP'
                  required
                  error={errors.dasar_jp}
                  hint='Menentukan JP resmi yang diisikan ke tabel beban.'
                >
                  <TrSelect
                    value={form.dasar_jp}
                    disabled={locked || !acuan}
                    invalid={!!errors.dasar_jp}
                    onChange={(e) => pilihDasar(e.target.value as DasarJP)}
                  >
                    <option value='' disabled>
                      Pilih dasar JP
                    </option>
                    <option value='intrakurikuler'>Intrakurikuler saja</option>
                    <option value='total'>Intrakurikuler + kokurikuler</option>
                  </TrSelect>
                </Field>
                <Field label='Jam wajib mengajar' required error={errors.jam_wajib}>
                  <UnitInput
                    value={form.jam_wajib}
                    unit='JP / minggu'
                    disabled={locked}
                    invalid={!!errors.jam_wajib}
                    onChange={(v) => set('jam_wajib', v)}
                  />
                </Field>
                <Field label='Rasio siswa per rombel — SD' error={errors.rasio_sd}>
                  <UnitInput
                    value={form.rasio_sd}
                    unit='siswa'
                    disabled={locked}
                    invalid={!!errors.rasio_sd}
                    onChange={(v) => set('rasio_sd', v)}
                  />
                </Field>
                <Field label='Rasio siswa per rombel — SMP' error={errors.rasio_smp}>
                  <UnitInput
                    value={form.rasio_smp}
                    unit='siswa'
                    disabled={locked}
                    invalid={!!errors.rasio_smp}
                    onChange={(v) => set('rasio_smp', v)}
                  />
                </Field>
                <Field label='Rasio siswa per rombel — SMA/SMK' error={errors.rasio_sma}>
                  <UnitInput
                    value={form.rasio_sma}
                    unit='siswa'
                    disabled={locked}
                    invalid={!!errors.rasio_sma}
                    onChange={(v) => set('rasio_sma', v)}
                  />
                </Field>
                <Field
                  label='Batas pensiun dikeluarkan'
                  error={errors.batas_tmt_pensiun}
                  hint='Guru dengan pensiun aktif tidak dihitung tersedia.'
                >
                  <DateInput
                    prefix='TMT pensiun ≤'
                    value={form.batas_tmt_pensiun}
                    disabled={locked}
                    invalid={!!errors.batas_tmt_pensiun}
                    onChange={(v) => set('batas_tmt_pensiun', v)}
                  />
                </Field>
              </div>

              <div className='flex flex-col gap-3'>
                <div className='flex flex-wrap items-center gap-3'>
                  <p className='text-ink flex-1 text-sm font-medium'>
                    Beban JP per rombel per minggu
                    {jenjangAktif ? ` (${jenjangAktif})` : ''}
                  </p>
                  {form.jenjang.length > 1 && (
                    <div className='flex flex-wrap gap-1.5'>
                      {JENJANG.filter((j) => form.jenjang.includes(j)).map((j) => (
                        <button
                          key={j}
                          type='button'
                          onClick={() => setTab(j)}
                          className={cn(
                            'cursor-pointer rounded-[8px] px-3 py-1.5 text-[13px] font-medium',
                            j === jenjangAktif
                              ? 'bg-ink text-on-action'
                              : 'border-line text-ink hover:bg-sunken border'
                          )}
                        >
                          {j}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {jenjangAktif && (
                  <BebanTable
                    jenjang={jenjangAktif}
                    rows={rows}
                    tingkat={tingkat}
                    locked={locked}
                    onChange={setRows}
                  />
                )}
                {!locked && resmi && !samaBeban(rows, resmi) && (
                  <div className='flex flex-wrap items-center gap-3'>
                    <p className='text-ink-2 flex-1 text-xs'>
                      Beban {jenjangAktif} berbeda dari {acuan?.peraturan}.
                    </p>
                    <TrButton variant='ghost' size='sm' onClick={() => setRows(resmi)}>
                      Isi sesuai peraturan
                    </TrButton>
                  </div>
                )}
                {rows.some((r) => r.pilihan) && (
                  <p className='text-ink-3 text-xs'>
                    Mapel pilihan dihitung dari jumlah kelompok belajar yang diisi sekolah, bukan
                    dari semua rombel.
                  </p>
                )}
                {jenjangAktif === 'SD' && (
                  <p className='text-ink-3 text-xs'>
                    Kebutuhan Guru Kelas SD dihitung dari jumlah rombel; isi beban hanya untuk mapel
                    yang punya guru sendiri (mis. PJOK).
                  </p>
                )}
                {errors.beban_form && (
                  <p className='text-st-ditolak-fg flex items-center gap-1.5 text-xs'>
                    <Lu.CircleAlert className='size-3.5' />
                    {errors.beban_form}
                  </p>
                )}
              </div>

              {periode?.terkunci ? (
                <Callout
                  tone='neutral'
                  icon={<Lu.Lock className='size-[18px]' />}
                  title='Parameter terkunci'
                >
                  Masa pembaruan sudah dibuka, jadi parameter tidak bisa diubah lagi. Tenggat bisa
                  diperpanjang dari halaman pantau pembaruan.
                </Callout>
              ) : canEdit ? (
                <>
                  <Callout tone='info' title='Parameter terkunci setelah masa pembaruan dibuka'>
                    Periksa dulu sebelum menyimpan. Perubahan nanti butuh penghitungan ulang semua
                    sekolah.
                  </Callout>
                  <div className='flex flex-wrap justify-end gap-3'>
                    <TrButton
                      variant='secondary'
                      size='lg'
                      className='font-medium'
                      onClick={() => router.back()}
                    >
                      Batal
                    </TrButton>
                    <TrButton
                      size='lg'
                      className='font-medium'
                      icon={<Lu.Save className='size-4' />}
                      loading={save.isPending}
                      loadingText='Menyimpan…'
                      onClick={submit}
                    >
                      Simpan parameter
                    </TrButton>
                  </div>
                </>
              ) : null}
            </Panel>
          </>
        }
        aside={
          <>
            <StafProgres periode={periode} step={periode?.terkunci ? undefined : 1} />
            {lalu && (
              <SummaryPanel
                title='Ringkasan periode lalu'
                items={[
                  { label: 'Tahun ajaran', value: lalu.tahun_ajaran },
                  { label: 'Acuan', value: lalu.acuan_peraturan },
                  {
                    label: 'Jam wajib mengajar',
                    value: `${lalu.jam_wajib} JP / minggu`
                  },
                  {
                    label: 'Status',
                    value: laluProgres
                      ? laluProgres.total
                        ? `Ditetapkan untuk ${laluProgres.ditetapkan} dari ${laluProgres.total} sekolah`
                        : 'Masa pembaruan belum dibuka'
                      : '—'
                  }
                ]}
              />
            )}
          </>
        }
      />
    </>
  );
}

function JenjangSelect({
  value,
  onChange,
  disabled,
  invalid
}: {
  value: Jenjang[];
  onChange: (v: Jenjang[]) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const label = JENJANG.filter((j) => value.includes(j)).join(', ');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        className={cn(
          controlCls(invalid),
          'relative flex cursor-pointer items-center pr-10 text-left'
        )}
      >
        <span className={cn(!label && 'text-ink-3')}>{label || 'Pilih jenjang'}</span>
        <Lu.ChevronDown className='text-ink-2 pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='start' className='min-w-[220px]'>
        {JENJANG.map((j) => (
          <DropdownMenuCheckboxItem
            key={j}
            checked={value.includes(j)}
            closeOnClick={false}
            onCheckedChange={(c) =>
              onChange(
                c
                  ? JENJANG.filter((x) => x === j || value.includes(x))
                  : value.filter((x) => x !== j)
              )
            }
          >
            {j}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BebanTable({
  jenjang,
  rows,
  tingkat,
  locked,
  onChange
}: {
  jenjang: Jenjang;
  rows: BebanRow[];
  tingkat: number[];
  locked: boolean;
  onChange: (rows: BebanRow[]) => void;
}) {
  const update = (key: string, patch: Partial<BebanRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <div className='border-line rounded-[14px] border px-4 pt-3 pb-4'>
      <div className='w-full overflow-x-auto'>
        <table className='w-full min-w-[560px] border-separate border-spacing-0 text-[13px]'>
          <thead>
            <tr className='text-ink-2 text-xs font-medium'>
              <th className='bg-sunken rounded-l-[10px] px-3 py-2.5 text-left font-medium'>
                Mata pelajaran
              </th>
              <th className='bg-sunken px-3 py-2.5 text-left font-medium'>Pilihan</th>
              {tingkat.map((t, i) => (
                <th
                  key={t}
                  className={cn(
                    'bg-sunken px-3 py-2.5 text-left font-medium',
                    i === tingkat.length - 1 && locked && 'rounded-r-[10px] text-right'
                  )}
                >
                  {kelas(t)}
                </th>
              ))}
              {!locked && (
                <th className='bg-sunken w-10 rounded-r-[10px]'>
                  <span className='sr-only'>Aksi</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={tingkat.length + 3} className='text-ink-2 px-3 py-6 text-center'>
                  Belum ada beban JP untuk {jenjang}.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.key} className='[&>td]:border-line [&:not(:first-child)>td]:border-t'>
                <td className='text-ink px-3 py-2'>
                  {locked ? (
                    <span className='block py-1.5'>{r.mapel}</span>
                  ) : (
                    <input
                      value={r.mapel}
                      maxLength={100}
                      placeholder='Nama mapel'
                      aria-label='Nama mapel'
                      onChange={(e) => update(r.key, { mapel: e.target.value })}
                      className='border-control focus:border-focus w-full min-w-[160px] rounded-[8px] border px-2.5 py-1.5 outline-none'
                    />
                  )}
                </td>
                <td className='text-ink px-3 py-2'>
                  {locked ? (
                    r.pilihan ? (
                      'Ya'
                    ) : (
                      '—'
                    )
                  ) : (
                    <input
                      type='checkbox'
                      checked={r.pilihan}
                      aria-label={`${r.mapel || 'Mapel baru'} adalah mapel pilihan`}
                      onChange={(e) => update(r.key, { pilihan: e.target.checked })}
                      className='accent-ink size-4 cursor-pointer'
                    />
                  )}
                </td>
                {tingkat.map((t, i) => (
                  <td
                    key={t}
                    className={cn(
                      'text-ink px-3 py-2',
                      locked && i === tingkat.length - 1 && 'text-right'
                    )}
                  >
                    {locked ? (
                      r.jp[t] ? (
                        `${r.jp[t].replace('.', ',')} JP`
                      ) : (
                        '—'
                      )
                    ) : (
                      <div className='relative w-[84px]'>
                        <input
                          type='number'
                          min={0}
                          max={40}
                          step='any'
                          value={r.jp[t] ?? ''}
                          aria-label={`JP ${r.mapel} ${kelas(t)}`}
                          onChange={(e) =>
                            update(r.key, {
                              jp: { ...r.jp, [t]: e.target.value }
                            })
                          }
                          className='border-control focus:border-focus w-full rounded-[8px] border py-1.5 pr-8 pl-2.5 outline-none'
                        />
                        <span className='text-ink-3 pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs'>
                          JP
                        </span>
                      </div>
                    )}
                  </td>
                ))}
                {!locked && (
                  <td className='px-1 py-2 text-right'>
                    <button
                      type='button'
                      aria-label={`Hapus ${r.mapel || 'baris'}`}
                      onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
                      className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
                    >
                      <Lu.Trash2 className='size-4' />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!locked && (
        <TrButton
          variant='ghost'
          size='sm'
          className='mt-2'
          icon={<Lu.Plus className='size-3.5' />}
          onClick={() => onChange([...rows, { key: rowKey(), mapel: '', pilihan: false, jp: {} }])}
        >
          Tambah mapel
        </TrButton>
      )}
    </div>
  );
}
