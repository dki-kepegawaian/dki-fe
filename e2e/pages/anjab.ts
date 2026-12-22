import type { Berkas } from '../support/data';
import { Halaman } from './base';

export class HalamanAnjab extends Halaman {
  lencana = this.page.locator('h1 + span');
  berkas = this.page.locator('input[type=file]').first();
  rombel = (kelas: string) => this.page.getByLabel(`Jumlah rombel Kelas ${kelas}`, { exact: true });
  siswa = (kelas: string) => this.page.getByLabel(`Jumlah siswa Kelas ${kelas}`, { exact: true });
  mapelRiil = (guru: string) => this.page.getByLabel(`Mapel riil ${guru}`, { exact: true });
  jpRiil = (guru: string) => this.page.getByLabel(`JP riil ${guru}`, { exact: true });
  tersimpanOtomatis = this.page.getByText(/^Draf tersimpan otomatis/);

  bukaSekolah = (id: string) => this.page.goto(`/dashboard/anjab/sekolah/${id}`);
  bukaImpor = (periodeId: string) => this.page.goto(`/dashboard/anjab/periode/${periodeId}/impor`);
  bukaPantau = (periodeId: string) => this.page.goto(`/dashboard/anjab?periode=${periodeId}`);
  bukaMonitoring = (periodeId: string) =>
    this.page.goto(`/dashboard/anjab/monitoring?periode=${periodeId}`);

  pilihBerkas = (berkas: Berkas) => this.berkas.setInputFiles(berkas);
  konfirmasi = (tombol: string) => this.dialog().getByRole('button', { name: tombol }).click();

  async kirim(tombol = 'Kirim pembaruan') {
    await this.tombol(tombol).click();
    await this.konfirmasi('Ya, kirim pembaruan');
  }
}
