import { type Locator, expect } from '@playwright/test';
import type { Berkas } from '../support/data';
import { Halaman } from './base';

export class HalamanDisiplin extends Halaman {
  lencana = this.page.locator('h1 + span');
  cariGuru = this.page.getByRole('main').getByPlaceholder('Ketik NIP atau nama guru');
  isianPin = this.page.locator('input[autocomplete="one-time-code"]');
  terbuka = this.page.getByText('Status terbuka sementara.');

  radio = (nama: string) => this.page.getByRole('radio', { name: nama, exact: true });

  bukaDaftar = () => this.buka('/dashboard/disiplin', 'Sikap Disiplin');
  bukaKasus = (id: string) => this.page.goto(`/dashboard/disiplin/${id}`);
  bukaLaporkan = () => this.buka('/dashboard/disiplin/laporkan', 'Laporkan dugaan pelanggaran');

  /** Kotak unggah modul ini tidak berlabel; dikenali dari judul di dalam kotaknya. */
  async unggahKotak(judul: string, berkas: Berkas) {
    await this.page
      .locator('div:has(> input[type=file])')
      .filter({ hasText: judul })
      .last()
      .locator('> input[type=file]')
      .setInputFiles(berkas);
  }

  async pilihGuru(nama: string) {
    await this.cariGuru.fill(nama);
    await this.opsi(new RegExp(nama)).click();
  }

  async bukaPin(pin: string) {
    await this.isianPin.fill(pin);
    await this.tombol('Buka status').click();
  }

  async konfirmasi(tombol: string) {
    await this.page.getByRole('dialog').getByRole('button', { name: tombol }).click();
  }

  /** PIN 6 digit yang tampil sekali di dialog. */
  async bacaPin(dialog: Locator): Promise<string> {
    const angka = dialog.getByText(/^\d{6}$/);
    await expect(angka).toBeVisible();
    return (await angka.innerText()).trim();
  }
}
