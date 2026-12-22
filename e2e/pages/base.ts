import { type Locator, type Page, expect } from '@playwright/test';
import type { Berkas } from '../support/data';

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
    return this.kotak(label, dalam).locator('input:not([type=file]), select, textarea').first();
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
