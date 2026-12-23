import type { Berkas } from '../support/data';
import { Halaman } from './base';

export class HalamanLogbook extends Halaman {
  bukaPegawai = (id: string, bulan: string) =>
    this.page.goto(`/dashboard/kinerja-p3k/logbook/${id}?bulan=${bulan}`);

  async isi(o: { tanggal?: string; uraian?: string; capaian?: string; bukti?: Berkas }) {
    const d = this.dialog();
    if (o.tanggal !== undefined) await this.isiTanggal(this.isian('Tanggal', d), o.tanggal);
    if (o.uraian !== undefined) await this.isian('Uraian kegiatan', d).fill(o.uraian);
    if (o.capaian !== undefined) await this.isian('Capaian', d).fill(o.capaian);
    if (o.bukti) await this.unggah('Bukti', o.bukti, d);
  }
  simpan = () => this.dialog().getByRole('button', { name: 'Simpan' }).click();
}
