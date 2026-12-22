import { Halaman } from './base';

export class HalamanDapodik extends Halaman {
  cari = this.page.getByRole('textbox', { name: 'Cari tiket' });
  berkas = this.page.locator('input[type=file]');
  kirim = this.tombol('Kirim tiket');
  radio = (nama: string | RegExp) => this.page.getByRole('radio', { name: nama });

  bukaLayanan = () => this.buka('/dashboard/dapodik', 'Ajukan layanan Dapodik');
  bukaAntrean = () => this.buka('/dashboard/dapodik', 'Tinjau tiket Dapodik');
  bukaForm = (layanan: string) => this.page.goto(`/dashboard/dapodik/ajukan?layanan=${layanan}`);

  async isiRevisi(nik: string, email: string) {
    await this.isian('Nama operator lama').fill('Operator Lama Uji');
    await this.isian('Nama operator baru').fill('Operator Baru Uji');
    await this.isian('NIK operator baru').fill(nik);
    await this.isian('Email operator baru').fill(email);
    await this.isian('Alasan pergantian').fill('Operator lama pindah tugas.');
  }
}
