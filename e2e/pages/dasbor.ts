import { Halaman } from './base';

export class HalamanDasbor extends Halaman {
  pilihBulan = this.page.getByRole('combobox', { name: 'Pilih bulan' });
  /** Baris data tabel (tanpa baris judul). */
  isiTabel = this.page.getByRole('row').filter({ has: this.page.getByRole('cell') });
  galat = this.page.getByText('Gagal memuat data');

  /** Kartu rekap per layanan. */
  kartu = (judul: string) =>
    this.page
      .locator('div:has(> h2)')
      .filter({ has: this.page.getByRole('heading', { name: judul, exact: true }) });
}
