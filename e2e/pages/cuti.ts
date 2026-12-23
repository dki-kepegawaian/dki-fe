import type { Berkas } from '../support/data';
import { Halaman } from './base';

export class HalamanCuti extends Halaman {
  nip = () => this.isian('NIP guru');
  jenis = () => this.isian('Jenis cuti');
  mulai = () => this.isian('Tanggal mulai');
  selesai = () => this.isian('Tanggal selesai');
  alasan = () => this.isian('Alasan cuti');
  pemilihBerkas = this.page.locator('input[type=file]');
  setujuKepsek = this.centang('Permohonan sudah disetujui dan ditandatangani Kepala Sekolah');
  kirim = this.tombol(/^(Ajukan cuti|Mengirim…)$/);

  bukaAjukan = () => this.buka('/dashboard/cuti/ajukan', 'Ajukan cuti guru');
  bukaDetail = (id: string, judul: string) => this.buka(`/dashboard/cuti/${id}`, judul);

  async pilihGuru(guru: { nip: string; nama: string }) {
    await this.nip().fill(guru.nip);
    await this.page.getByText('Data ditemukan').waitFor();
  }

  async isi(o: { mulai: string; selesai: string; alasan?: string; berkas?: Berkas }) {
    await this.isiTanggal(this.mulai(), o.mulai);
    await this.isiTanggal(this.selesai(), o.selesai);
    await this.alasan().fill(o.alasan ?? 'Keperluan keluarga');
    if (o.berkas) await this.pemilihBerkas.setInputFiles(o.berkas);
    await this.setujuKepsek.check();
  }

  async nilaiBerkas(lengkap: string, terbaca: string, catatan?: string) {
    await this.page.getByRole('radio', { name: lengkap, exact: true }).click();
    await this.page.getByRole('radio', { name: terbaca, exact: true }).click();
    if (catatan) await this.isian(/Catatan untuk sekolah/).fill(catatan);
    await this.tombol(catatan ? 'Kirim catatan perbaikan' : /^Berkas lengkap/).click();
  }

  /** Nomor, tanggal, dan pindaian surat; opsional untuk keputusan Ditolak. */
  async isiKeputusan(keputusan: string, nomor: string, tanggalSurat: string, berkas: Berkas) {
    await this.page.getByRole('radio', { name: keputusan, exact: true }).click();
    await this.isian(/^Nomor surat/).fill(nomor);
    await this.isiTanggal(this.isian(/^Tanggal surat/), tanggalSurat);
    await this.pemilihBerkas.setInputFiles(berkas);
  }
}
