import { readFile } from 'node:fs/promises';
import type { Berkas } from '../support/data';
import { Halaman } from './base';

export class HalamanArsip extends Halaman {
  lencana = this.page.locator('h1 + span');
  /** Input berkas tersembunyi: pertama dokumen utama, kedua lampiran. */
  berkasUtama = this.page.locator('input[type=file]').first();
  simpan = this.tombol('Simpan ke arsip');
  versi = (n: number) => this.page.getByRole('listitem').filter({ hasText: new RegExp(`v${n}`) });

  bukaBaru = (guruId: string) => this.page.goto(`/dashboard/arsip/baru?guru=${guruId}`);
  bukaDetail = (id: string) => this.page.goto(`/dashboard/arsip/${id}`);
  bukaLog = (cari: string) =>
    this.page.goto(`/dashboard/arsip/log?search=${encodeURIComponent(cari)}`);

  pilihBerkas = (berkas: Berkas) => this.berkasUtama.setInputFiles(berkas);

  /** Klik yang memicu unduhan; mengembalikan nama dan isi berkas. */
  async unduh(tombol: ReturnType<Halaman['tombol']>) {
    // Chromium headless mengunduh PDF di bingkai pratinjau (nama UUID); itu bukan unduhan pengguna.
    const tunggu = this.page.waitForEvent(
      'download',
      (d) => !/^[0-9a-f-]{36}\.pdf$/.test(d.suggestedFilename())
    );
    await tombol.click();
    const unduhan = await tunggu;
    return { nama: unduhan.suggestedFilename(), isi: await readFile(await unduhan.path()) };
  }
}
