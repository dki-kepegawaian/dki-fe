import { Halaman } from './base';

export class HalamanProfil extends Halaman {
  bukaProfil = (judul: string | RegExp = /Profil/) => this.buka('/dashboard/profil', judul);
  bukaBantuan = () => this.buka('/dashboard/bantuan', 'Bantuan & kontak Sudin');

  async gantiSandi(lama: string, baru: string, ulang = baru) {
    await this.isian('Kata sandi saat ini').fill(lama);
    await this.isian('Kata sandi baru').fill(baru);
    await this.isian('Ulangi kata sandi baru').fill(ulang);
    await this.tombol('Simpan kata sandi').click();
  }

  /** Nilai baris berlabel di kartu data (dt/dd). */
  nilai = (label: string) =>
    this.page
      .locator('dt', { hasText: new RegExp(`^${label}$`) })
      .locator('xpath=..')
      .locator('dd');

  dialogKontak = this.dialog(/Ubah kontak Sudin/);
}
