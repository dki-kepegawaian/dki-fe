import { expect, type Locator } from '@playwright/test';
import { pdf } from '../support/data';
import { BERKAS_KP, KODE_KP, type KodeKP } from '../support/kp';
import { Halaman } from './base';

const DASAR = '/dashboard/kenaikan-pangkat';

export class HalamanKP extends Halaman {
  nip = this.page.getByLabel('NIP guru');
  cariData = this.tombol(/^(Cari data|Mencari…)$/);
  ajukan = this.tombol(/^(Ajukan|Mengirim…)$/);

  bukaBeranda = () => this.buka(DASAR, 'Kenaikan pangkat');
  bukaAjukan = () => this.buka(`${DASAR}/ajukan`, 'Buat pengajuan kenaikan pangkat');
  bukaKirim = () => this.buka(`${DASAR}/kirim-bkd`, 'Kirim usulan ke BKD');
  bukaDetail = (id: string, judul: string | RegExp) => this.buka(`${DASAR}/${id}`, judul);

  async cari(nip: string) {
    await this.nip.fill(nip);
    await this.cariData.click();
  }

  /** Baris unggah satu berkas. */
  slot(kode: KodeKP): Locator {
    return this.page
      .locator('div:has(> input[type=file])')
      .filter({ has: this.page.getByText(BERKAS_KP[kode], { exact: true }) });
  }

  async unggahKe(kode: KodeKP, berkas = pdf(`${kode}.pdf`)) {
    await this.slot(kode).locator('input[type=file]').setInputFiles(berkas);
    await expect(this.slot(kode)).toContainText(`${berkas.name} ·`);
  }

  async unggahSemua() {
    for (const k of KODE_KP) await this.unggahKe(k);
  }

  penilaian = (kode: KodeKP) =>
    this.page.getByRole('radiogroup', { name: `Penilaian ${BERKAS_KP[kode]}`, exact: true });

  nilai = (kode: KodeKP, hasil: 'Valid' | 'Tidak Valid') =>
    this.penilaian(kode).getByRole('radio', { name: hasil, exact: true });

  alasan = () => this.page.getByPlaceholder(/^Alasan tidak valid/);

  async nilaiSemua(tidakValid: KodeKP[] = []) {
    for (const k of KODE_KP)
      await this.nilai(k, tidakValid.includes(k) ? 'Tidak Valid' : 'Valid').click();
  }

  /** Kirim batch berisi usulan tertentu saja; usulan milik test lain tidak ikut. */
  async pilihUsulan(nomor: string[]) {
    await expect(this.centang(`Pilih ${nomor[0]}`)).toBeVisible();
    await this.centang('Pilih semua').uncheck();
    for (const n of nomor) await this.centang(`Pilih ${n}`).check();
    await expect(this.tombol(`Catat pengiriman (${nomor.length})`)).toBeVisible();
  }
}
