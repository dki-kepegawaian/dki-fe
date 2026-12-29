import { expect } from '@playwright/test';
import { Halaman } from './base';

export class HalamanPendidik extends Halaman {
  cari = this.page.getByRole('textbox', { name: 'Cari nama atau NIP' });
  dialogTambah = this.dialog('Tambah pendidik');
  dialogUbah = this.dialog('Ubah data pendidik');

  /** Nilai di kartu detail pendidik. */
  nilai = (label: string) =>
    this.page
      .locator('dt', { hasText: new RegExp(`^${label}$`) })
      .locator('xpath=..')
      .locator('dd');

  bukaDaftar = () => this.buka('/dashboard/pendidik', 'Data Pendidik dan Tendik');

  async bukaTambah() {
    await this.tombol('Tambah pendidik').click();
    await expect(this.dialogTambah).toBeVisible();
  }

  async simpanBaru() {
    await this.dialogTambah.getByRole('button', { name: 'Tambah pendidik' }).click();
  }
}
