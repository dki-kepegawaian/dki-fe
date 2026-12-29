import { expect, type Locator } from '@playwright/test';
import { pdf } from '../support/data';
import {
  type KodePensiun,
  kodeUntuk,
  LABEL_PENSIUN,
  STATUS_NIKAH,
  type StatusNikah
} from '../support/pensiun';
import { Halaman } from './base';

export class HalamanPensiun extends Halaman {
  nip = () => this.isian('NIP guru');
  lanjut = this.tombol('Lanjut unggah berkas');
  ajukan = this.tombol(/^(Ajukan|Mengirim…)$/);
  aps = this.centang('Pensiun atas permintaan sendiri (TMT sebelum batas usia)');
  bulanAps = () => this.isian('TMT pensiun');
  statusNikah = () => this.isian('Status pernikahan');
  periksa = this.centang('Saya sudah memeriksa isi setiap berkas');

  bukaAjukan = () => this.buka('/dashboard/pensiun/ajukan', 'Buat pengajuan pensiun');
  bukaDetail = (id: string, judul: string | RegExp) => this.buka(`/dashboard/pensiun/${id}`, judul);

  async pilihGuru(guru: { nip: string; nama: string }) {
    await this.nip().fill(guru.nip);
    await expect(this.page.getByText('Data ditemukan')).toBeVisible();
  }

  /** Tanpa `status`: menikah (bawaan layar). */
  async keLangkahBerkas(guru: { nip: string; nama: string }, status?: StatusNikah) {
    await this.bukaAjukan();
    await this.pilihGuru(guru);
    if (status) await this.pilih(this.statusNikah(), STATUS_NIKAH[status]);
    await this.lanjut.click();
    const jumlah = status ? kodeUntuk(status).length : 14;
    await expect(this.judul(`Unggah ${jumlah} berkas pensiun`)).toBeVisible();
  }

  async batalkan(alasan: string) {
    await this.tombol(/^Batalkan pengajuan$/).click();
    await this.isian('Alasan pembatalan', this.dialog()).fill(alasan);
    await this.tombol('Ya, batalkan pengajuan').click();
    await expect(this.toast('Pengajuan pensiun dibatalkan')).toBeVisible();
  }

  /** Baris unggah satu berkas di langkah 2 atau halaman perbaikan. */
  slot(kode: KodePensiun): Locator {
    return this.page
      .locator('div:has(> input[type=file])')
      .filter({ has: this.page.getByText(LABEL_PENSIUN[kode], { exact: true }) });
  }

  async unggahKe(kode: KodePensiun, berkas = pdf(`${kode}.pdf`)) {
    await this.slot(kode).locator('input[type=file]').setInputFiles(berkas);
    await expect(this.slot(kode).getByText(`${berkas.name} · PDF`)).toBeVisible();
  }

  /** Baris penilaian staf untuk satu berkas. */
  penilaian(kode: KodePensiun): Locator {
    return this.page
      .locator('div:has(> div > div > button[aria-pressed])')
      .filter({ has: this.page.getByText(LABEL_PENSIUN[kode], { exact: true }) });
  }

  nilai = (kode: KodePensiun, hasil: 'Valid' | 'Tidak valid') =>
    this.penilaian(kode).getByRole('button', { name: hasil, exact: true });

  alasan = (kode: KodePensiun) => this.penilaian(kode).getByRole('textbox');
}
