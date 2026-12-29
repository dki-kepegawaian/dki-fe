'use client';

// C4 Penerimaan Surat Fisik (staf_sudin). Bisa menandai banyak pengajuan sekaligus.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import { TrSelect } from '@/components/teralur/pilihan';
import { DateInput } from '@/components/teralur/tanggal';
import {
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  FieldHint,
  PageTitle,
  Panel,
  PanelTitle,
  PersonCell,
  ProgressPanel,
  TrButton,
  TrTable,
  TrTextarea
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { tgl } from '@/lib/format';
import { cutiKeys, cutiListQuery, stafSudinQuery } from '../api/queries';
import { kembalikanCuti, terimaSuratFisik } from '../api/service';
import type { Cuti } from '../api/types';
import { hariLiburQuery } from '@/lib/hari-kerja';
import { hariIniISO, hariKerjaSejak, jenisLabel, perluNotaDinas } from '../utils';
import { DialogAlasan, PillRadio, pesanGalat } from './shared';

function Cek({
  checked,
  indeterminate,
  onChange,
  label
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type='checkbox'
      aria-label={label}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className='accent-action size-5 cursor-pointer rounded-[5px]'
    />
  );
}

const tglPendek = (d: string) => tgl(d).replace(/ \d{4}$/, '');

export function TerimaSuratFisik({ preselect }: { preselect?: string }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const list = useQuery(cutiListQuery({ status: 'menunggu_surat_fisik', per_page: 1000 }));
  const staf = useQuery({
    ...stafSudinQuery(),
    enabled: me?.role === 'staf_sudin'
  });
  const bisaCatat = me?.role === 'staf_sudin'; // peran lain hanya memantau

  const [dipilih, setDipilih] = React.useState<Set<string>>(
    () => new Set(preselect ? [preselect] : [])
  );
  const [tanggal, setTanggal] = React.useState(hariIniISO);
  const [penerima, setPenerima] = React.useState('');
  const [nota, setNota] = React.useState<'ya' | 'tidak'>('ya');
  const [catatan, setCatatan] = React.useState('');
  const [errTanggal, setErrTanggal] = React.useState<string>();

  const libur = useQuery(hariLiburQuery());
  const rows = list.data?.data ?? [];
  const ids = rows.map((r) => r.id);
  const nPilih = ids.filter((i) => dipilih.has(i)).length;
  const satu = nPilih === 1 ? rows.find((r) => dipilih.has(r.id)) : undefined;
  const semua = rows.length > 0 && nPilih === rows.length;
  const perluNota = rows.some((r) => dipilih.has(r.id) && perluNotaDinas(r.jenis));
  const penerimaId = penerima || me?.id || '';

  // Pengajuan paling lama yang belum diantar lebih dari 3 hari kerja sejak berkas diperiksa.
  const terlambat = rows
    .filter((r) => hariKerjaSejak(r.diperiksa_at ?? r.updated_at, libur.data) > 3)
    .sort((a, b) => (a.diperiksa_at ?? '').localeCompare(b.diperiksa_at ?? ''))[0];

  const mut = useMutation({
    mutationFn: () =>
      terimaSuratFisik({
        cuti_ids: ids.filter((i) => dipilih.has(i)),
        tanggal_diterima: tanggal,
        penerima_id: penerimaId || undefined,
        nota_dinas_ada: perluNota,
        catatan: catatan.trim() || undefined
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: cutiKeys.all });
      toast.success('Surat fisik diterima', {
        description: `${r.diterima.join(', ')} diteruskan ke tanda tangan pejabat.`
      });
      setDipilih(new Set());
      setCatatan('');
    },
    onError: (e) => toast.error('Gagal menyimpan', { description: pesanGalat(e) })
  });

  const [kembali, setKembali] = React.useState(false);
  const mutKembali = useMutation({
    mutationFn: (v: { id: string; catatan: string }) => kembalikanCuti(v.id, v.catatan),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: cutiKeys.all });
      toast.success('Pengajuan dikembalikan', {
        description: `${r.nomor} · ${r.pendidik?.nama ?? ''} dikembalikan ke sekolah.`
      });
      setKembali(false);
      setDipilih(new Set());
    },
    onError: (e) => toast.error('Gagal mengembalikan pengajuan', { description: pesanGalat(e) })
  });

  const toggle = (id: string, v: boolean) =>
    setDipilih((s) => {
      const n = new Set(s);
      if (v) n.add(id);
      else n.delete(id);
      return n;
    });

  const submit = () => {
    if (!tanggal) return setErrTanggal('Tanggal diterima wajib diisi.');
    if (tanggal > hariIniISO()) return setErrTanggal('Tanggal diterima tidak boleh di masa depan.');
    setErrTanggal(undefined);
    mut.mutate();
  };

  const kolom: Column<Cuti>[] = [
    {
      key: 'cek',
      header: (
        <Cek
          label='Pilih semua'
          checked={semua}
          indeterminate={nPilih > 0 && !semua}
          onChange={(v) => setDipilih(v ? new Set(ids) : new Set())}
        />
      ),
      width: 40,
      cell: (c) => (
        <Cek
          label={`Pilih ${c.nomor}`}
          checked={dipilih.has(c.id)}
          onChange={(v) => toggle(c.id, v)}
        />
      )
    },
    {
      key: 'nomor',
      header: 'Nomor',
      width: 132,
      cell: (c) => <span className='text-sm whitespace-nowrap'>{c.nomor}</span>
    },
    {
      key: 'guru',
      header: 'Guru & sekolah',
      width: 196,
      cell: (c) => <PersonCell large name={c.pendidik?.nama ?? '—'} sub={c.sekolah?.nama} />
    },
    {
      key: 'jenis',
      header: 'Jenis',
      width: 112,
      cell: (c) => <span className='text-sm'>{jenisLabel(c.jenis)}</span>
    },
    {
      key: 'diajukan',
      header: 'Diajukan',
      width: 'flex',
      cell: (c) => <span className='text-sm'>{tglPendek(c.created_at)}</span>
    }
  ];
  const columns = bisaCatat ? kolom : kolom.filter((k) => k.key !== 'cek');

  return (
    <>
      <Crumb trail='Cuti / Penerimaan surat fisik' />
      <PageTitle
        title='Penerimaan surat fisik'
        description='Tandai surat asli dan nota dinas yang sudah diterima di loket. Cuti sakit tanpa nota dinas.'
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-3 p-5'>
              <PanelTitle
                action={
                  <span className='text-ink-2 text-[13px]'>
                    {rows.length} pengajuan{bisaCatat && ` · ${nPilih} dipilih`}
                  </span>
                }
              >
                Menunggu surat fisik
              </PanelTitle>
              {list.isError ? (
                <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
              ) : (
                <TrTable
                  bare
                  columns={columns}
                  rows={rows}
                  rowKey={(c) => c.id}
                  loading={list.isLoading}
                  empty={
                    <EmptyState
                      icon={<Lu.Mailbox className='size-5' />}
                      title='Tidak ada surat yang ditunggu'
                      description='Pengajuan yang berkas digitalnya sudah lengkap akan tampil di sini.'
                    />
                  }
                />
              )}
            </Panel>

            {bisaCatat && (
              <Panel className='flex flex-col gap-4'>
                <PanelTitle>Catat penerimaan · {nPilih} dipilih</PanelTitle>
                <div className='flex flex-col gap-4 sm:flex-row'>
                  <Field label='Tanggal diterima' required error={errTanggal}>
                    <DateInput
                      value={tanggal}
                      max={hariIniISO()}
                      invalid={!!errTanggal}
                      onChange={(v) => {
                        setTanggal(v);
                        setErrTanggal(undefined);
                      }}
                    />
                  </Field>
                  <Field label='Penerima' required>
                    <TrSelect value={penerimaId} onChange={(e) => setPenerima(e.target.value)}>
                      {me && !staf.data?.data.some((a) => a.id === me.id) && (
                        <option value={me.id}>{me.name}</option>
                      )}
                      {staf.data?.data.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </TrSelect>
                  </Field>
                </div>
                {perluNota && (
                  <Field label='Nota dinas kecamatan dilampirkan?'>
                    <PillRadio
                      value={nota}
                      onChange={setNota}
                      options={[
                        { value: 'ya', label: 'Ya, ada' },
                        { value: 'tidak', label: 'Tidak ada' }
                      ]}
                    />
                  </Field>
                )}
                <div className='flex flex-col gap-1.5'>
                  <Field label='Catatan (opsional)'>
                    <TrTextarea
                      rows={2}
                      maxLength={1000}
                      value={catatan}
                      placeholder='Mis. diterima di loket layanan, surat asli lengkap'
                      onChange={(e) => setCatatan(e.target.value)}
                    />
                  </Field>
                  <FieldHint>
                    {perluNota &&
                      'Jika nota dinas tidak ada, pengajuan tidak dapat ditandai diterima. '}
                    Pilih satu pengajuan untuk mengembalikannya ke sekolah.
                  </FieldHint>
                </div>
                <div className='flex flex-wrap items-center justify-end gap-3'>
                  <TrButton
                    variant='secondary'
                    disabled={mut.isPending || nPilih === 0}
                    onClick={() => setDipilih(new Set())}
                  >
                    Batalkan pilihan
                  </TrButton>
                  <TrButton
                    variant='secondary'
                    disabled={mut.isPending || !satu}
                    onClick={() => setKembali(true)}
                    icon={<Lu.ArrowLeft className='size-4' />}
                  >
                    Kembalikan ke sekolah
                  </TrButton>
                  <TrButton
                    disabled={nPilih === 0 || (perluNota && nota !== 'ya')}
                    loading={mut.isPending}
                    loadingText='Menyimpan…'
                    onClick={submit}
                    icon={<Lu.Check className='size-4' />}
                  >
                    Tandai diterima ({nPilih})
                  </TrButton>
                </div>
              </Panel>
            )}
          </>
        }
        aside={
          <>
            {terlambat && (
              <div className='bg-sunken flex items-start gap-3 rounded-[14px] px-[18px] py-4'>
                <Lu.Clock3 className='text-ink-2 mt-0.5 size-5 shrink-0' />
                <div className='flex flex-col gap-1 leading-[1.4]'>
                  <p className='text-ink text-sm font-semibold'>Surat lewat 3 hari kerja</p>
                  <p className='text-ink-2 text-[13px]'>
                    {terlambat.nomor} belum diantar sejak{' '}
                    {tglPendek(terlambat.diperiksa_at ?? terlambat.updated_at)}. Hubungi operator
                    sekolah.
                  </p>
                </div>
              </div>
            )}
            <ProgressPanel
              steps={[
                { label: 'Berkas digital diperiksa', state: 'done' },
                {
                  label: perluNota ? 'Terima surat fisik + nota dinas' : 'Terima surat fisik',
                  note: 'Anda',
                  state: 'current'
                },
                {
                  label: 'Tanda tangan basah pejabat',
                  note: 'Di luar sistem',
                  state: 'todo'
                },
                { label: 'Catat keputusan', state: 'todo' }
              ]}
            />
          </>
        }
      />
      <DialogAlasan
        key={satu?.id}
        open={kembali && !!satu}
        onOpenChange={setKembali}
        title='Kembalikan pengajuan ke sekolah?'
        items={[
          { label: 'Nomor', value: satu?.nomor },
          { label: 'Guru', value: satu?.pendidik?.nama },
          { label: 'Sekolah', value: satu?.sekolah?.nama }
        ]}
        label='Catatan untuk sekolah'
        placeholder='Mis. nota dinas kecamatan belum dilampirkan'
        consequence='Status menjadi Perlu Perbaikan. Sekolah bisa mengirim ulang tanpa mengganti berkas digital.'
        confirmLabel='Ya, kembalikan'
        loadingText='Mengirim…'
        loading={mutKembali.isPending}
        onKirim={(catatan) => satu && mutKembali.mutate({ id: satu.id, catatan })}
      />
    </>
  );
}
