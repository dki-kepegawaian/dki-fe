import { type Locator, type Page, expect } from '@playwright/test';
import type { Berkas } from '../support/data';

// Dropdown dan kalender berupa tombol [data-isian]; input tersembunyi pendampingnya dilewati.
const ISIAN = 'input:not([type=file]):not([aria-hidden=true]), textarea, [data-isian]';

/** Bagian yang sama di semua layar Teralur. Page Object per modul mewarisi kelas ini. */
export class Halaman {
  constructor(readonly page: Page) {}

  judul = (teks: string | RegExp) => this.page.getByRole('heading', { level: 1, name: teks });
  tombol = (nama: string | RegExp) => this.page.getByRole('button', { name: nama });
  tautan = (nama: string | RegExp) => this.page.getByRole('link', { name: nama });
  tab = (nama: string | RegExp) => this.page.getByRole('tab', { name: nama });
  /** Tombol saringan bentuk menu, mis. "Status: Semua 12". */
  saringan = (label: string) => this.page.getByRole('button', { name: new RegExp(`^${label}: `) });
  pilihan = (nama: string | RegExp) => this.page.getByRole('radio', { name: nama });
  centang = (nama: string | RegExp) => this.page.getByRole('checkbox', { name: nama });
  baris = (teks: string | RegExp) => this.page.getByRole('row').filter({ hasText: teks });
  toast = (teks: string | RegExp) =>
    this.page.locator('[data-sonner-toast]').filter({ hasText: teks });
  dialog = (judul?: string | RegExp) => this.page.getByRole('dialog', { name: judul });

  /**
   * Kotak satu isian beserta label, petunjuk, dan galatnya. Dipakai juga untuk isian berkas,
   * yang kotak input-nya tersembunyi sehingga tidak bisa dicari dengan getByLabel.
   */
  kotak(label: string | RegExp, dalam: Page | Locator = this.page): Locator {
    const pola =
      typeof label === 'string'
        ? new RegExp(`^\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\*?\\s*$`)
        : label;
    return dalam
      .locator('div')
      .filter({ has: this.page.locator(':scope > label', { hasText: pola }) });
  }

  isian(label: string | RegExp, dalam?: Page | Locator): Locator {
    return this.kotak(label, dalam).locator(ISIAN).first();
  }

  opsi = (nama: string | RegExp) =>
    this.page.getByRole('option', { name: nama, exact: typeof nama === 'string' });

  /** Pilih satu opsi dropdown menurut teksnya. */
  async pilih(isian: Locator, opsi: string | RegExp) {
    await isian.click();
    await this.opsi(opsi).click();
    await expect(this.page.getByRole('listbox')).toHaveCount(0);
  }

  /** Pilih tanggal YYYY-MM-DD lewat kalender; kosong = hapus tanggalnya. */
  async isiTanggal(isian: Locator, iso: string) {
    await isian.click();
    if (iso) {
      const [y, m] = iso.split('-').map(Number);
      const kalender = this.page.locator('[data-slot=calendar]');
      // Tahun lebih dulu: bulan yang di luar batas tahun itu tidak bisa dipilih.
      await this.pilih(kalender.getByRole('combobox', { name: 'Pilih tahun' }), String(y));
      const bulan = kalender.getByRole('combobox', { name: 'Pilih bulan' });
      await bulan.click();
      await this.page
        .getByRole('option')
        .nth(m - 1)
        .click();
      await kalender.locator(`td[data-day="${iso}"] button`).click();
    } else await this.tombol('Kosongkan').click();
    await expect(this.page.locator('[data-slot=calendar]')).toHaveCount(0);
  }

  /** Pilih bulan YYYY-MM. */
  async isiBulan(isian: Locator, iso: string) {
    await isian.click();
    const panel = this.page.locator('[data-slot=popover-content]');
    const tahun = Number(iso.slice(0, 4));
    for (;;) {
      const kini = Number(await panel.locator('[aria-live]').innerText());
      if (kini === tahun) break;
      await panel.getByRole('button', { name: kini > tahun ? /sebelumnya/ : /berikutnya/ }).click();
    }
    await panel
      .locator('[aria-pressed]')
      .nth(Number(iso.slice(5, 7)) - 1)
      .click();
  }

  async unggah(label: string | RegExp, berkas: Berkas | Berkas[], dalam?: Page | Locator) {
    await this.kotak(label, dalam).locator('input[type=file]').setInputFiles(berkas);
  }

  async saring(label: string, pilihan: string | RegExp) {
    await this.saringan(label).click();
    await this.page.getByRole('menuitemradio', { name: pilihan }).click();
  }

  async buka(path: string, judul?: string | RegExp) {
    await this.page.goto(path);
    if (judul) await expect(this.judul(judul)).toBeVisible();
  }
}
