import type { Api, Pelaku } from './api';
import { type Berkas, pdf, unik } from './data';

/** Arsip baru milik guru; `jenis_dokumen` unik agar mudah dicari. */
export function arsipkan(
  api: Api,
  pendidikId: string,
  o: { pelaku?: Pelaku; berkas?: Berkas; lampiran?: Berkas; jenis?: string } = {}
) {
  return api.ok(o.pelaku ?? 'staf', 'POST', '/api/arsip', {
    form: {
      pendidik_id: pendidikId,
      kategori: 'sk',
      jenis_dokumen: o.jenis ?? unik('SK Uji'),
      berkas: o.berkas ?? pdf('utama.pdf'),
      ...(o.lampiran ? { lampiran: o.lampiran } : {})
    }
  });
}

export const versiBaru = (api: Api, id: string, berkas: Berkas = pdf('versi.pdf', 3000)) =>
  api.ok('staf', 'POST', `/api/arsip/${id}/versi`, { form: { berkas } });
