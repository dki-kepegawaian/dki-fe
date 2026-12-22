import { Halaman } from './base';

export class HalamanNotifikasi extends Halaman {
  /** Tombol "Notifikasi" di bilah atas, beserta angkanya. */
  tombolAtas = this.page.locator('header').getByRole('link', { name: /Notifikasi/ });
  tandaiSemua = this.tombol('Tandai semua dibaca');

  bukaNotifikasi = () => this.buka('/dashboard/notifikasi', 'Notifikasi');

  /** Baris notifikasi yang memuat `teks`. */
  butir = (teks: string | RegExp) =>
    this.page
      .locator('div:has(> button)')
      .filter({ hasText: teks })
      .filter({ has: this.page.getByRole('button', { name: 'Buka' }) });
}
