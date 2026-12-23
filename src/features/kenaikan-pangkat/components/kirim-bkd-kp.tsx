'use client';

// K4 Kirim Usulan ke BKD (staf Sudin): batch usulan terverifikasi + catat surat pengantar.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { DateInput } from '@/components/teralur/tanggal';
import {
  Callout,
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  FieldError,
  PageTitle,
  Panel,
  PersonCell,
  ProgressPanel,
  TrButton,
  TrInput,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { selCsv } from '@/lib/csv';
import { nip, tglPanjang } from '@/lib/format';
import { kpKeys, kpListQuery } from '../api/queries';
import { kirimBKD } from '../api/service';
import type { KenaikanPangkat } from '../api/types';
import {
  cekPdf,
  golPanah,
  KP_BASE,
  KPBadge,
  labelPeriode,
  langkahKP,
  PdfPicker,
  peranKP,
  periodeSekarang,
  tglIso
} from './shared';

interface Errors {
  nomor?: string;
  tanggal?: string;
  bukti?: string;
  pilih?: string;
}

function unduhCsv(rows: KenaikanPangkat[]) {
  const head = [
    'No. registrasi',
    'Nama',
    'NIP',
    'Sekolah',
    'Golongan lama',
    'Golongan baru',
    'Pangkat baru'
  ];
  const body = rows.map((r) =>
    [
      r.nomor,
      r.pendidik?.nama ?? '',
      nip(r.pendidik?.nip),
      r.sekolah?.nama ?? '',
      r.golongan_lama,
      r.golongan_baru,
      r.pangkat_baru
    ]
      .map(selCsv)
      .join(',')
  );
  const blob = new Blob([[head.map(selCsv).join(','), ...body].join('\n')], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `daftar-usulan-kp-${tglIso()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function KirimBkdKP() {
  const me = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const list = useQuery(kpListQuery({ status: 'terverifikasi', per_page: 1000 }));
  const rows = React.useMemo(() => list.data?.data ?? [], [list.data]);
  const [unchecked, setUnchecked] = React.useState<Set<string>>(new Set());
  const [nomor, setNomor] = React.useState('');
  const [tanggal, setTanggal] = React.useState(tglIso());
  const [bukti, setBukti] = React.useState<File | null>(null);
  const [errors, setErrors] = React.useState<Errors>({});
  const [confirm, setConfirm] = React.useState(false);

  const dipilih = rows.filter((r) => !unchecked.has(r.id));
  const n = dipilih.length;
  const semua = rows.length > 0 && n === rows.length;
  const staf = peranKP(me.data?.role) === 'staf';

  const kirim = useMutation({
    mutationFn: () =>
      kirimBKD({
        ids: dipilih.map((r) => r.id),
        nomor_surat_pengantar: nomor.trim(),
        tanggal_kirim: tanggal,
        bukti
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: kpKeys.all });
      setConfirm(false);
      toast.success(`${res.diusulkan.length} usulan dikirim ke BKD`, {
        description: `Surat pengantar ${nomor.trim()} · ${res.diusulkan.join(', ')}`
      });
      router.push(KP_BASE);
    },
    onError: (e) => toast.error('Gagal mencatat pengiriman', { description: e.message })
  });

  function lanjut() {
    const e: Errors = {};
    if (n === 0) e.pilih = 'Pilih minimal satu usulan.';
    if (!nomor.trim()) e.nomor = 'Nomor surat pengantar wajib diisi.';
    if (!tanggal) e.tanggal = 'Tanggal kirim wajib diisi.';
    else if (tanggal > tglIso()) e.tanggal = 'Tanggal kirim tidak boleh di masa depan.';
    if (bukti) {
      const err = cekPdf(bukti);
      if (err) e.bukti = err;
    }
    setErrors(e);
    if (Object.keys(e).length === 0) setConfirm(true);
  }

  const toggle = (id: string) =>
    setUnchecked((p) => {
      const s = new Set(p);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const cb = 'accent-action size-[18px] cursor-pointer';
  const columns: Column<KenaikanPangkat>[] = [
    {
      key: 'cek',
      header: (
        <input
          type='checkbox'
          aria-label='Pilih semua'
          className={cb}
          checked={semua}
          onChange={() => setUnchecked(semua ? new Set(rows.map((r) => r.id)) : new Set())}
        />
      ),
      width: 48,
      cell: (r) => (
        <input
          type='checkbox'
          aria-label={`Pilih ${r.nomor}`}
          className={cb}
          checked={!unchecked.has(r.id)}
          onChange={() => toggle(r.id)}
        />
      )
    },
    { key: 'nomor', header: 'No. registrasi', width: 115, cell: (r) => r.nomor },
    {
      key: 'guru',
      header: 'Guru',
      width: 230,
      cell: (r) => <PersonCell large name={r.pendidik?.nama ?? '—'} sub={r.sekolah?.nama} />
    },
    {
      key: 'usulan',
      header: 'Usulan',
      width: 'flex',
      cell: (r) => golPanah(r.golongan_lama, r.golongan_baru)
    },
    {
      key: 'status',
      header: 'Status',
      width: 130,
      align: 'right',
      cell: (r) => <KPBadge status={r.status} />
    }
  ];

  const periode = rows[0]?.periode ?? periodeSekarang().periode;

  return (
    <>
      <PageTitle
        back={{ href: KP_BASE, label: 'Kembali ke kenaikan pangkat' }}
        title='Kirim usulan ke BKD'
        description={`Periode ${labelPeriode(periode)} · ${list.data?.pagination.total ?? rows.length} usulan terverifikasi`}
      />
      <DetailLayout
        main={
          <>
            <Callout
              tone='info'
              title='Pengiriman ke BKD dilakukan di luar sistem'
              icon={<Lu.Send className='size-[18px]' />}
            >
              Kirim surat pengantar dan berkas ke BKD Provinsi DKI Jakarta, lalu catat nomor
              suratnya di sini.
            </Callout>

            <Panel className='flex flex-col gap-4'>
              <div className='flex items-center gap-2'>
                <h2 className='text-ink flex-1 text-base leading-[1.4] font-semibold'>
                  Usulan dalam batch ini
                </h2>
                <span className='text-ink-2 text-[13px]'>
                  {n} dipilih dari {rows.length} Terverifikasi
                </span>
              </div>
              {list.isError ? (
                <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
              ) : (
                <TrTable
                  bare
                  columns={columns}
                  rows={rows}
                  rowKey={(r) => r.id}
                  loading={list.isLoading}
                  empty={
                    <EmptyState
                      icon={<Lu.Send className='size-5' />}
                      title='Belum ada usulan terverifikasi'
                      description='Usulan yang berkasnya sudah Valid semua akan muncul di sini untuk dikirim ke BKD.'
                    />
                  }
                />
              )}
              <FieldError>{errors.pilih}</FieldError>
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <div className='flex flex-col gap-3'>
                <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>
                  Catat pengiriman
                </h2>
                <p className='text-ink-2 text-[13px]'>
                  Tujuan: Badan Kepegawaian Daerah Provinsi DKI Jakarta
                </p>
              </div>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-[1fr_240px]'>
                <Field label='Nomor surat pengantar' required error={errors.nomor}>
                  <TrInput
                    value={nomor}
                    maxLength={100}
                    invalid={!!errors.nomor}
                    onChange={(e) => setNomor(e.target.value)}
                    placeholder='mis. 0045/KP.02.03/2027'
                  />
                </Field>
                <Field label='Tanggal kirim' required error={errors.tanggal}>
                  <DateInput
                    value={tanggal}
                    max={tglIso()}
                    invalid={!!errors.tanggal}
                    onChange={setTanggal}
                  />
                </Field>
              </div>
              <PdfPicker
                label='Bukti pengiriman (tanda terima BKD)'
                file={bukti}
                onChange={(f) => {
                  setBukti(f);
                  setErrors((p) => ({ ...p, bukti: f ? (cekPdf(f) ?? undefined) : undefined }));
                }}
                error={errors.bukti}
                hint='Opsional · PDF, maks. 2 MB'
              />
              <div className='flex flex-wrap items-center gap-3'>
                <p className='text-ink-2 min-w-[200px] flex-1 text-xs leading-[1.4]'>
                  Status {n === 1 ? 'usulan' : `${n} usulan`} berubah menjadi Diusulkan ke BKD.
                </p>
                <TrButton
                  variant='ghost'
                  className='text-sm'
                  icon={<Lu.Download className='size-4' />}
                  disabled={n === 0}
                  onClick={() => unduhCsv(dipilih)}
                >
                  Unduh daftar usulan
                </TrButton>
                <TrButton
                  className='text-sm'
                  icon={<Lu.Send className='size-4' />}
                  disabled={!staf || n === 0}
                  onClick={lanjut}
                >
                  Catat pengiriman ({n})
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={<ProgressPanel steps={langkahKP('terverifikasi', 'staf', { kirimMode: true })} />}
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Catat pengiriman ke BKD?'
        items={[
          {
            label: 'Usulan',
            value: `${n} usulan · ${dipilih
              .slice(0, 3)
              .map((r) => r.nomor)
              .join(', ')}${n > 3 ? ', …' : ''}`
          },
          { label: 'Nomor surat pengantar', value: nomor.trim() },
          { label: 'Tanggal kirim', value: tanggal ? tglPanjang(tanggal) : '—' },
          { label: 'Bukti pengiriman', value: bukti?.name ?? 'Tidak dilampirkan' }
        ]}
        consequence='Status usulan berubah menjadi Diusulkan ke BKD dan operator sekolah diberi tahu. Tindakan ini tidak dapat dibatalkan.'
        confirmLabel='Ya, catat pengiriman'
        loadingText='Mengirim…'
        loading={kirim.isPending}
        onConfirm={() => kirim.mutate()}
      />
    </>
  );
}
