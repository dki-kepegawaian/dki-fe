'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { SaranInput } from '@/components/teralur/pilihan';
import { Field, PersonCell } from '@/components/teralur/ui';
import { nip } from '@/lib/format';
import { pendidikListQuery } from '../api/queries';
import { type Pendidik, statusLabel } from '../api/types';
import { identitas } from '../utils';

/** NIP boleh diketik dengan spasi; nama dikirim apa adanya. */
const rapikan = (q: string) => (/^[\d\s]+$/.test(q) ? q.replace(/\s/g, '') : q.trim());

/** Saran guru dalam lingkup akun (operator: sekolahnya, staf: wilayahnya). */
export function useSaranGuru(q: string, aktif: boolean, status?: string) {
  const [term, setTerm] = React.useState(() => rapikan(q));
  React.useEffect(() => {
    const t = setTimeout(() => setTerm(rapikan(q)), 300);
    return () => clearTimeout(t);
  }, [q]);
  const cari = useQuery({
    ...pendidikListQuery({ search: term || undefined, status_kepegawaian: status, per_page: 8 }),
    enabled: aktif,
    placeholderData: keepPreviousData
  });
  // Hasil baru sah bila sudah menyusul ketikan terakhir.
  const siap = term === rapikan(q) && cari.isSuccess && !cari.isPlaceholderData;
  return { hasil: cari.data?.data ?? [], memuat: aktif && cari.isFetching, term, siap };
}

export const BarisGuru = ({ p }: { p: Pendidik }) => (
  <PersonCell
    name={p.nama}
    sub={[identitas(p, nip), p.jabatan || statusLabel(p.status_kepegawaian), p.sekolah?.nama]
      .filter(Boolean)
      .join(' · ')}
  />
);

/** Cari lalu pilih satu guru dari dropdown. NIP 18 digit yang cocok langsung terpilih. */
export function CariGuru({
  label = 'NIP guru',
  dipilih,
  onPilih,
  error,
  hint,
  pesanKosong,
  awal = '',
  status,
  disabled,
  opsional
}: {
  label?: string;
  dipilih: { nip?: string | null; nama: string } | null;
  /** null = pilihan dibatalkan karena isian diketik ulang. */
  onPilih: (p: Pendidik | null) => void;
  error?: string;
  hint?: string;
  pesanKosong: string;
  /** NIP dari tautan: langsung dicari. */
  awal?: string;
  /** Batasi ke status kepegawaian ini (dipisah koma). */
  status?: string;
  disabled?: boolean;
  /** Label tanpa tanda wajib. */
  opsional?: boolean;
}) {
  const [q, setQ] = React.useState(awal);
  const [open, setOpen] = React.useState(false);
  const { hasil, memuat, term, siap } = useSaranGuru(
    q,
    !disabled && !dipilih && (open || !!q),
    status
  );

  const persis = siap && !dipilih && term.length === 18 && hasil.find((p) => p.nip === term);
  React.useEffect(() => {
    if (persis) onPilih(persis);
  });
  const tidakAda = siap && !dipilih && term.length >= 3 && hasil.length === 0;

  return (
    <Field
      label={label}
      required={!opsional}
      hint={hint}
      error={error || (tidakAda ? pesanKosong : undefined)}
    >
      <SaranInput
        cari
        saringServer
        value={dipilih ? nip(dipilih.nip) || dipilih.nama : q}
        onChange={(v) => {
          onPilih(null);
          setQ(v);
        }}
        items={hasil}
        kunci={(p) => p.id}
        render={(p) => <BarisGuru p={p} />}
        onPilih={(p) => {
          onPilih(p);
          setQ('');
        }}
        open={open && !dipilih && !disabled}
        onOpenChange={setOpen}
        memuat={memuat}
        kosong='Guru tidak ditemukan.'
        placeholder='Ketik NIP atau nama guru'
        invalid={!!error || tidakAda}
        disabled={disabled}
      />
    </Field>
  );
}

/** Nama bebas dengan saran dari data guru, untuk orang yang belum tentu guru. */
export function NamaGuruInput({
  value,
  onChange,
  onPilih,
  ...props
}: {
  value: string;
  onChange: (v: string) => void;
  /** `sebelum` = guru yang dipilih sebelumnya, untuk mengganti isian otomatisnya. */
  onPilih: (p: Pendidik, sebelum: Pendidik | null) => void;
  invalid?: boolean;
  maxLength?: number;
}) {
  const [open, setOpen] = React.useState(false);
  const terakhir = React.useRef<Pendidik | null>(null);
  const { hasil, memuat } = useSaranGuru(value, open);
  return (
    <SaranInput
      saringServer
      value={value}
      onChange={onChange}
      items={hasil}
      kunci={(p) => p.id}
      render={(p) => <BarisGuru p={p} />}
      onPilih={(p) => {
        onPilih(p, terakhir.current);
        terakhir.current = p;
      }}
      open={open}
      onOpenChange={setOpen}
      memuat={memuat}
      {...props}
    />
  );
}

/** Data guru dipakai bila ada; isian yang diketik sendiri tidak dihapus. */
export const isiDariGuru = (kini: string, guru?: string | null, sebelum?: string | null) =>
  guru || (kini === (sebelum ?? '') ? '' : kini);
