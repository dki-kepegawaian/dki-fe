import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { notifikasiBelumDibacaQuery, notifikasiKeys } from './api/queries';
import { bacaNotifikasi } from './api/service';
import { tautanKeRute } from './utils';

/** Notifikasi yang datang selagi halaman terbuka: tampilkan toast dan segarkan data di layar. */
export function useNotifikasiBaru(aktif: boolean) {
  const qc = useQueryClient();
  const router = useRouter();
  const { data } = useQuery({
    ...notifikasiBelumDibacaQuery(),
    enabled: aktif,
    refetchInterval: 5_000
  });
  const terakhir = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!data) return;
    const sebelum = terakhir.current;
    terakhir.current = Math.max(sebelum ?? 0, ...data.data.map((n) => Date.parse(n.created_at)));
    // Muatan pertama hanya jadi patokan: notifikasi lama tidak diumumkan ulang.
    if (sebelum === null) return;
    const baru = data.data.filter((n) => Date.parse(n.created_at) > sebelum);
    if (baru.length === 0) return;

    for (const n of baru.toReversed()) {
      const rute = tautanKeRute(n.tautan);
      toast(n.judul, {
        id: n.id,
        description: n.pesan,
        action: rute
          ? {
              label: 'Buka',
              onClick: () => {
                bacaNotifikasi(n.id)
                  .then(() => qc.invalidateQueries({ queryKey: notifikasiKeys.all }))
                  .catch(() => {}); // tetap belum dibaca; halamannya sudah terbuka
                router.push(rute);
              }
            }
          : undefined
      });
    }
    // staleTime Infinity = pratinjau berkas; memuat ulang akan mengedipkan dokumen yang sedang dibaca.
    void qc.invalidateQueries({
      predicate: (q) => !q.observers.some((o) => o.options.staleTime === Infinity)
    });
  }, [data, qc, router]);
}
