import type { Berkas } from '../support/data';
import { Halaman } from './base';

export class HalamanSurat extends Halaman {
  lencana = this.page.locator('h1 + span');
  nipGuru = this.isian('NIP guru');
  berkasPindai = this.page.locator('input[type=file]');
  cariData = this.tombol('Cari data');
  ditemukan = this.page.getByText('Data ditemukan · diisi otomatis');

  bukaBaru = (jenis: string) => this.page.goto(`/dashboard/surat/baru?jenis=${jenis}`);
  bukaSurat = (id: string, isi = false) =>
    this.page.goto(`/dashboard/surat/${id}${isi ? '?langkah=isi' : ''}`);

  async cariGuru(nip: string) {
    await this.nipGuru.fill(nip);
    await this.cariData.click();
  }

  pilihPindai = (berkas: Berkas) => this.berkasPindai.setInputFiles(berkas);

  async konfirmasi(tombol: string) {
    await this.page.getByRole('dialog').getByRole('button', { name: tombol }).click();
  }
}
