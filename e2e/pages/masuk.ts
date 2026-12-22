import { Halaman } from './base';

export class HalamanMasuk extends Halaman {
  pengguna = this.page.getByLabel('Nama pengguna');
  sandi = this.page.getByRole('textbox', { name: 'Kata sandi' });
  tombolMasuk = this.tombol(/^(Masuk|Memeriksa…)$/);
  galat = this.page.getByRole('alert').filter({ hasText: /\S/ });

  bukaMasuk = () => this.buka('/auth/sign-in', 'Masuk ke Teralur');

  async masuk(pengguna: string, sandi: string) {
    await this.pengguna.fill(pengguna);
    await this.sandi.fill(sandi);
    await this.tombolMasuk.click();
  }
}
