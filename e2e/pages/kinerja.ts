import { PARAMETER } from '../support/kinerja';
import { Halaman } from './base';

export class HalamanKinerja extends Halaman {
  lencana = this.page.locator('h1 + span');
  nilai = (parameter: string, n: number) => this.pilihan(`${parameter} ${n}`);

  bukaNilai = (pegawaiId: string, p: { tahun: number; semester: number }) =>
    this.page.goto(
      `/dashboard/kinerja-p3k/nilai?pegawai=${pegawaiId}&periode=${p.tahun}-${p.semester}`
    );
  bukaDraf = (id: string) => this.page.goto(`/dashboard/kinerja-p3k/${id}/nilai`);

  async isiNilai(angka: number[]) {
    for (const [i, n] of angka.entries()) await this.nilai(PARAMETER[i][1], n).click();
  }

  async buatDokumen() {
    await this.tombol('Buat dokumen penilaian').click();
    await this.dialog().getByRole('button', { name: 'Ya, buat dokumen' }).click();
  }
}
