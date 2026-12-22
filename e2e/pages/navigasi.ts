import { Halaman } from './base';

/** Kerangka aplikasi: menu samping dan bilah atas. */
export class HalamanKerangka extends Halaman {
  menu = this.page.getByRole('navigation', { name: 'Menu utama' });
  bukaMenu = this.tombol('Buka menu');
  cari = this.page.getByRole('search').getByRole('textbox');
  // Judul Field "Tidak punya akses" dan galat memuat.
  galatMuat = this.page.getByText('Gagal memuat data');
}
