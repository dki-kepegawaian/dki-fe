import { Halaman } from './base';

export class HalamanAkun extends Halaman {
  cari = this.page.getByRole('textbox', { name: 'Cari akun' });
  dialogTambah = this.dialog('Tambah akun');
  dialogUbah = this.dialog('Ubah akun');
  dialogSandi = this.dialog('Atur ulang kata sandi');

  bukaAkun = () => this.buka('/dashboard/akun', 'Kelola akun');

  /** Menu "Kelola" pada baris akun bernama `nama`. */
  async kelola(nama: string, aksi: 'Ubah akun' | 'Atur ulang kata sandi' | 'Nonaktifkan') {
    await this.cari.fill(nama);
    await this.baris(nama).getByRole('button', { name: 'Kelola' }).click();
    await this.page.getByRole('menuitem', { name: aksi }).click();
  }
}
