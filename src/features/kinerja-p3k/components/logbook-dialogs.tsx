'use client';

// Dialog logbook harian: isian operator sekolah dan pemeriksaan staf Sudin.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import { DateInput } from '@/components/teralur/tanggal';
import {
  Callout,
  Field,
  FilePicker,
  FileRow,
  formatSize,
  InfoGrid,
  TrButton,
  TrTextarea
} from '@/components/teralur/ui';
import { DialogForm } from '@/features/akun/components/akun-dialogs';
import { hariTgl } from '@/lib/format';
import type { StatusTone } from '@/lib/status';
import {
  buatLogbook,
  type Kehadiran,
  kembalikanLogbook,
  type Logbook,
  type LogbookIsian,
  logbookKeys,
  type LogbookStatus,
  setujuiLogbook,
  ubahLogbook
} from '../api/logbook';
import { LihatButton } from './shared';

export const KEHADIRAN: Record<Kehadiran, string> = {
  hadir: 'Hadir',
  izin: 'Izin',
  cuti: 'Cuti',
  sakit: 'Sakit',
  libur: 'Libur'
};

const STATUS: Record<LogbookStatus, { label: string; tone: StatusTone }> = {
  draf: { label: 'Draf', tone: 'draf' },
  diajukan: { label: 'Diajukan', tone: 'diproses' },
  perlu_perbaikan: { label: 'Perlu Perbaikan', tone: 'tindakan' },
  terverifikasi: { label: 'Terverifikasi', tone: 'selesai' }
};

export const LogbookBadge = ({ status }: { status: LogbookStatus }) => (
  <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
);

const SKOR = ['Sangat kurang', 'Kurang', 'Cukup', 'Baik', 'Sangat baik'];
export const skorLabel = (n: number | null) => (n ? `${n} · ${SKOR[n - 1]}` : '—');

/** Tanggal hari ini (YYYY-MM-DD) menurut WIB. */
export const hariIni = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

type Errors = Partial<Record<keyof LogbookIsian, string>>;

/** Dipasang hanya saat terbuka, jadi isiannya selalu mulai dari entri yang dipilih. */
export function LogbookFormDialog({
  pendidikId,
  entri,
  tanggalAwal,
  onClose
}: {
  pendidikId: string;
  entri: Logbook | null;
  tanggalAwal: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = React.useState<LogbookIsian>({
    tanggal: entri?.tanggal ?? tanggalAwal,
    kehadiran: entri?.kehadiran ?? 'hadir',
    uraian: entri?.uraian ?? '',
    capaian: entri?.capaian ?? '',
    bukti: null
  });
  const [errors, setErrors] = React.useState<Errors>({});
  const hadir = f.kehadiran === 'hadir';
  const ubah = (v: Partial<LogbookIsian>) => {
    setF((s) => ({ ...s, ...v }));
    setErrors({});
  };

  const m = useMutation({
    mutationFn: () => {
      const isian = { ...f, uraian: f.uraian.trim(), capaian: hadir ? f.capaian.trim() : '' };
      return entri ? ubahLogbook(entri.id, isian) : buatLogbook(pendidikId, isian);
    },
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: logbookKeys.all });
      toast.success('Logbook tersimpan', { description: hariTgl(r.tanggal) });
      onClose();
    },
    onError: (e) => toast.error('Logbook gagal disimpan', { description: e.message })
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Errors = {};
    if (!f.tanggal) e.tanggal = 'Isi tanggal.';
    else if (hadir && f.tanggal > hariIni())
      e.tanggal = 'Tanggal kegiatan tidak boleh melewati hari ini.';
    if (hadir && !f.uraian.trim()) e.uraian = 'Isi uraian kegiatan.';
    if (hadir && !f.capaian.trim()) e.capaian = 'Isi capaian.';
    if (f.bukti && !/\.(pdf|jpe?g|png)$/i.test(f.bukti.name))
      e.bukti = 'Bukti harus berupa PDF, JPG, atau PNG.';
    else if (f.bukti && f.bukti.size > 10 * 1024 * 1024) e.bukti = 'Ukuran bukti lebih dari 10 MB.';
    setErrors(e);
    if (Object.keys(e).length === 0) m.mutate();
  };

  return (
    <DialogForm
      open
      onOpenChange={onClose}
      busy={m.isPending}
      title={entri ? 'Ubah logbook' : 'Tambah logbook'}
      description='Satu catatan untuk satu hari. Bila ada beberapa kegiatan, tulis semuanya di uraian.'
    >
      <form onSubmit={submit} className='flex flex-col gap-4' noValidate>
        {entri?.catatan && (
          <Callout tone='warning' title='Catatan Sudin'>
            <p className='whitespace-pre-line'>{entri.catatan}</p>
          </Callout>
        )}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          <Field label='Tanggal' required error={errors.tanggal}>
            <DateInput
              value={f.tanggal}
              invalid={!!errors.tanggal}
              onChange={(v) => ubah({ tanggal: v })}
            />
          </Field>
          <Field label='Status hari' required>
            <TrSelect
              value={f.kehadiran}
              onChange={(e) => ubah({ kehadiran: e.target.value as Kehadiran })}
            >
              {Object.entries(KEHADIRAN).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </TrSelect>
          </Field>
        </div>
        <Field
          label={hadir ? 'Uraian kegiatan' : 'Keterangan'}
          required={hadir}
          error={errors.uraian}
        >
          <TrTextarea
            rows={3}
            maxLength={2000}
            value={f.uraian}
            invalid={!!errors.uraian}
            onChange={(e) => ubah({ uraian: e.target.value })}
          />
        </Field>
        {hadir && (
          <Field label='Capaian' required error={errors.capaian}>
            <TrTextarea
              rows={2}
              maxLength={1000}
              value={f.capaian}
              invalid={!!errors.capaian}
              placeholder='Mis. 30 berkas siswa selesai diarsipkan'
              onChange={(e) => ubah({ capaian: e.target.value })}
            />
          </Field>
        )}
        <Field label='Bukti' error={errors.bukti}>
          <div className='flex flex-col gap-2'>
            {entri?.bukti && !f.bukti && (
              <FileRow
                name={entri.bukti.nama_asli}
                meta={formatSize(entri.bukti.ukuran)}
                action={<LihatButton url={entri.bukti.url} />}
              />
            )}
            <FilePicker
              file={f.bukti}
              label={entri?.bukti ? 'Ganti bukti' : 'Pilih berkas'}
              invalid={!!errors.bukti}
              onChange={(bukti) => ubah({ bukti })}
            />
          </div>
        </Field>
        <div className='flex justify-end gap-3'>
          <TrButton variant='secondary' disabled={m.isPending} onClick={onClose}>
            Batal
          </TrButton>
          <TrButton type='submit' loading={m.isPending} loadingText='Menyimpan…'>
            Simpan
          </TrButton>
        </div>
      </form>
    </DialogForm>
  );
}

/** Rincian satu entri; staf Sudin memberi nilai lalu menyetujui, atau mengembalikan dengan catatan. */
export function LogbookPeriksaDialog({
  nama,
  entri,
  bisaPeriksa,
  onClose
}: {
  nama: string;
  entri: Logbook;
  bisaPeriksa: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const hadir = entri.kehadiran === 'hadir';
  const periksa = bisaPeriksa && entri.status === 'diajukan';
  const [nilai, setNilai] = React.useState('');
  const [catatan, setCatatan] = React.useState('');
  const [errors, setErrors] = React.useState<{ nilai?: string; catatan?: string }>({});

  const m = useMutation({
    mutationFn: (aksi: 'setujui' | 'kembalikan') =>
      aksi === 'setujui'
        ? setujuiLogbook(entri.id, hadir ? Number(nilai) : null)
        : kembalikanLogbook(entri.id, catatan.trim()),
    onSuccess: (_, aksi) => {
      void qc.invalidateQueries({ queryKey: logbookKeys.all });
      toast.success(aksi === 'setujui' ? 'Logbook terverifikasi' : 'Logbook dikembalikan', {
        description: `${nama} · ${hariTgl(entri.tanggal)}`
      });
      onClose();
    },
    onError: (e) => toast.error('Pemeriksaan gagal disimpan', { description: e.message })
  });

  return (
    <DialogForm
      open
      onOpenChange={onClose}
      busy={m.isPending}
      title={periksa ? 'Periksa logbook' : 'Rincian logbook'}
      description={`${nama} · ${hariTgl(entri.tanggal)}`}
    >
      <InfoGrid
        items={[
          { label: 'Status hari', value: KEHADIRAN[entri.kehadiran] },
          { label: 'Status', value: <LogbookBadge status={entri.status} /> }
        ]}
      />
      <InfoGrid
        columns={1}
        items={[
          {
            label: hadir ? 'Uraian kegiatan' : 'Keterangan',
            value: <span className='whitespace-pre-line'>{entri.uraian || '—'}</span>
          },
          ...(hadir
            ? [
                {
                  label: 'Capaian',
                  value: <span className='whitespace-pre-line'>{entri.capaian}</span>
                }
              ]
            : []),
          ...(entri.status === 'terverifikasi' && hadir
            ? [{ label: 'Nilai', value: skorLabel(entri.nilai) }]
            : [])
        ]}
      />
      {entri.bukti ? (
        <FileRow
          name={entri.bukti.nama_asli}
          meta={formatSize(entri.bukti.ukuran)}
          action={<LihatButton url={entri.bukti.url}>Lihat bukti</LihatButton>}
        />
      ) : (
        <p className='text-ink-2 text-[13px]'>Tidak ada bukti yang dilampirkan.</p>
      )}
      {entri.catatan && (
        <Callout tone='warning' title='Catatan Sudin'>
          <p className='whitespace-pre-line'>{entri.catatan}</p>
        </Callout>
      )}
      {periksa && (
        <>
          {hadir && (
            <Field label='Nilai' error={errors.nilai} hint='Wajib diisi untuk menyetujui.'>
              <TrSelect
                value={nilai}
                onChange={(e) => {
                  setNilai(e.target.value);
                  setErrors({});
                }}
              >
                <option value=''>Pilih nilai</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {skorLabel(n)}
                  </option>
                ))}
              </TrSelect>
            </Field>
          )}
          <Field
            label='Catatan perbaikan'
            error={errors.catatan}
            hint='Wajib diisi untuk mengembalikan.'
          >
            <TrTextarea
              rows={2}
              maxLength={1000}
              value={catatan}
              invalid={!!errors.catatan}
              onChange={(e) => {
                setCatatan(e.target.value);
                setErrors({});
              }}
            />
          </Field>
        </>
      )}
      <div className='flex flex-wrap justify-end gap-3'>
        {periksa ? (
          <>
            <TrButton
              variant='secondary'
              disabled={m.isPending}
              onClick={() =>
                catatan.trim()
                  ? m.mutate('kembalikan')
                  : setErrors({ catatan: 'Isi catatan agar sekolah tahu yang perlu diperbaiki.' })
              }
            >
              Kembalikan
            </TrButton>
            <TrButton
              loading={m.isPending}
              loadingText='Menyimpan…'
              onClick={() =>
                hadir && !nilai ? setErrors({ nilai: 'Pilih nilai 1–5.' }) : m.mutate('setujui')
              }
            >
              Setujui
            </TrButton>
          </>
        ) : (
          <TrButton variant='secondary' onClick={onClose}>
            Tutup
          </TrButton>
        )}
      </div>
    </DialogForm>
  );
}
