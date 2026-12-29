import { HalamanDapodik } from '../pages/dapodik';
import type { Api } from '../support/api';
import { MB, digitUnik, hariKerja, pdf, png, unik } from '../support/data';
import { JS, buatOperator, buatStaf, buatTiket, tinjauTiket } from '../support/navigasi';
import { expect, test } from '../support/test';

const nikTersamar = (n: string) => `${n.slice(0, 4)} ${n.slice(4, 6)}•• •••• ${n.slice(12)}`;

/** Kirim tiket "lainnya" mentah, untuk menguji batas panjang di server. */
function kirimLainnya(api: Api, isi: number, uraian: number) {
  return api.kirim('operator', 'POST', '/api/dapodik', {
    form: {
      jenis: 'lainnya',
      uraian: 'u'.repeat(uraian),
      isian: JSON.stringify({ catatan: 'i'.repeat(isi) })
    }
  });
}

test.describe('Layanan Dapodik', () => {
  test(
    'DAPODIK-POS-01 alur tiket dengan info tambahan',
    { tag: '@e2e' },
    async ({ api, masuk }) => {
      test.slow();
      const uraian = unik('Permintaan akun');
      const op = new HalamanDapodik(await masuk('operator'));
      await op.bukaLayanan();
      await op.radio(/^Lainnya/).click();
      await op.tombol('Lanjut isi formulir').click();
      await op.isian('Uraian permintaan').fill(uraian);
      await op.kirim.click();
      await expect(op.toast('Tiket terkirim')).toBeVisible();
      await expect(op.judul('Status tiket Dapodik')).toBeVisible();
      const id = op.page.url().split('/').pop()!;
      const tiket = () => api.ok('operator', 'GET', `/api/dapodik/${id}`);
      const { nomor, status } = await tiket();
      expect(status).toBe('baru');

      const staf = new HalamanDapodik(await masuk('staf'));
      await staf.page.goto(`/dashboard/dapodik/${id}`);
      await staf.radio('Perlu info tambahan').click();
      await staf.isian('Info yang perlu dilengkapi sekolah').fill('Lampirkan nama lengkap PTK.');
      await staf.tombol('Minta info tambahan').click();
      await expect(staf.toast('Permintaan info terkirim')).toBeVisible();
      await expect.poll(async () => (await tiket()).status).toBe('perlu_info_tambahan');

      await op.page.reload();
      await expect(op.judul('Lengkapi tiket Dapodik')).toBeVisible();
      await expect(op.page.getByText('Lampirkan nama lengkap PTK.')).toBeVisible();
      await op.isian('Balasan untuk admin').fill('Sudah kami lengkapi.');
      await op.tombol('Kirim kelengkapan').click();
      await expect(op.toast('Kelengkapan terkirim')).toBeVisible();
      await expect.poll(async () => (await tiket()).status).toBe('baru');

      await staf.page.reload();
      await expect(staf.page.getByText('Sudah kami lengkapi.')).toBeVisible();
      await staf.isian('Catatan penyelesaian').fill('Akun sudah dibuat di Dapodik.');
      await staf.tombol('Tandai selesai & kirim catatan').click();
      await staf.tombol('Ya, tandai selesai').click();
      await expect(staf.toast('Tiket selesai')).toContainText(nomor);

      const akhir = await tiket();
      expect(akhir.status).toBe('selesai');
      expect(akhir.riwayat.map((h: { ke_status: string }) => h.ke_status)).toEqual([
        'baru',
        'perlu_info_tambahan',
        'baru',
        'selesai'
      ]);
      await op.page.reload();
      await expect(op.page.getByText('Akun sudah dibuat di Dapodik.')).toBeVisible();
      await op.tombol('Lihat riwayat').click();
      await expect(op.page.getByRole('listitem').filter({ hasText: 'Perlu Info' })).toBeVisible();
    }
  );

  test('DAPODIK-POS-02 tiket revisi akun operator', { tag: '@sanity' }, async ({ masuk }) => {
    const nik = digitUnik(16);
    const d = new HalamanDapodik(await masuk('operator'));
    await d.bukaForm('revisi_akun_operator');
    await d.isiRevisi(nik, 'operator.baru@teralur.test');
    await d.berkas.nth(0).setInputFiles(pdf('sk.pdf'));
    await d.berkas.nth(1).setInputFiles(pdf('surat.pdf'));
    await d.kirim.click();
    await expect(d.toast('Tiket terkirim')).toContainText(/DPK-\d{4}-\d{4}/);
    await expect(d.page).toHaveURL(/\/dashboard\/dapodik\/[0-9a-f-]{36}$/);
    await expect(d.page.getByText(nikTersamar(nik))).toBeVisible();
    await expect(d.page.getByText(nik)).toHaveCount(0);
  });

  test(
    'DAPODIK-POS-03 tiket perbaikan data PTK',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      // Awalan "Aaa" agar masuk 100 nama pertama pada daftar PTK.
      const nama = unik('Aaa Uji PTK');
      const op = await buatOperator(api, JS);
      const guru = await api.guru(JS, { nama });
      const d = new HalamanDapodik(await masuk(op.sesi));
      await d.bukaForm('perbaikan_data_ptk');
      await d.pilih(d.isian('PTK'), new RegExp(nama));
      await d.isian('Data yang diperbaiki').fill('Tanggal lahir');
      await d.isian('Uraian permintaan').fill('Tanggal lahir di Dapodik salah.');
      await d.kirim.click();
      await expect(d.toast('Tiket terkirim')).toBeVisible();
      await expect(d.page).toHaveURL(/\/dapodik\/[0-9a-f-]{36}$/);
      await expect(d.page.getByText(guru.nama)).toBeVisible();
    }
  );

  test('DAPODIK-POS-04 cari dan saring antrean', { tag: '@regression' }, async ({ api, masuk }) => {
    const staf = await buatStaf(api, JS);
    const op = await buatOperator(api, JS);
    const baru = await buatTiket(api, op.sesi);
    const selesai = await buatTiket(api, op.sesi);
    await tinjauTiket(api, staf.sesi, selesai.id, 'selesai');

    const d = new HalamanDapodik(await masuk(staf.sesi));
    await d.bukaAntrean();
    await d.cari.fill(baru.nomor);
    await expect(d.baris(baru.nomor)).toBeVisible();
    await expect(d.baris(selesai.nomor)).toHaveCount(0);
    await d.cari.fill(selesai.nomor);
    await d.saring('Status', /^Selesai/);
    await expect(d.baris(selesai.nomor)).toBeVisible();
    await expect(d.baris(baru.nomor)).toHaveCount(0);

    // Urutan baris mengikuti tenggat.
    await d.cari.fill('');
    await d.saring('Status', /^Semua/);
    await expect(async () => {
      const data: { nomor: string; tenggat: string }[] = await api.ok(
        staf.sesi,
        'GET',
        '/api/dapodik',
        { query: { urut: 'tenggat', per_page: 10 } }
      );
      const tenggat = data.map((t) => t.tenggat);
      expect(tenggat).toEqual(tenggat.toSorted());
      await expect(d.page.getByRole('row').filter({ hasText: /DPK-/ })).toContainText(
        data.map((t) => t.nomor),
        { timeout: 3000 }
      );
    }).toPass();
  });

  test(
    'DAPODIK-NEG-01 NIK, email, atau lampiran salah',
    { tag: '@regression' },
    async ({ masuk }) => {
      const d = new HalamanDapodik(await masuk('operator'));
      let kirim = 0;
      d.page.on('request', (r) => {
        if (r.method() === 'POST' && r.url().endsWith('/api/dapodik')) kirim++;
      });
      await d.bukaForm('revisi_akun_operator');
      await d.isiRevisi(digitUnik(15), 'tanpa@domain');
      await d.berkas.nth(0).setInputFiles(pdf('sk.pdf'));
      await expect(d.kirim).toBeDisabled();
      await expect(d.page.getByText('Unggah surat permohonan')).toBeVisible();
      await d.berkas.nth(1).setInputFiles(pdf('surat.pdf'));
      await d.kirim.click();
      await expect(d.page.getByText('NIK harus 16 digit angka.')).toBeVisible();
      await expect(d.page.getByText('Format email belum benar.')).toBeVisible();
      expect(kirim).toBe(0);
    }
  );

  test(
    'DAPODIK-NEG-02 lampiran bukan PDF atau di atas 2 MB',
    { tag: '@regression' },
    async ({ masuk }) => {
      const d = new HalamanDapodik(await masuk('operator'));
      await d.bukaForm('revisi_akun_operator');
      await d.berkas.first().setInputFiles(png('foto.png'));
      await expect(d.page.getByText('Berkas harus PDF.')).toBeVisible();
      await d.berkas.nth(1).setInputFiles(pdf('besar.pdf', 3 * MB));
      await expect(d.page.getByText('Ukuran berkas lebih dari 2 MB.')).toBeVisible();
    }
  );

  test(
    'DAPODIK-NEG-03 tiket sudah ditinjau staf lain',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const tiket = await buatTiket(api, 'operator');
      const dua: HalamanDapodik[] = [];
      for (let i = 0; i < 2; i++) {
        const d = new HalamanDapodik(await masuk('staf'));
        await d.page.goto(`/dashboard/dapodik/${tiket.id}`);
        await d.isian('Catatan penyelesaian').fill(`Selesai oleh konteks ${i + 1}.`);
        await d.tombol('Tandai selesai & kirim catatan').click();
        dua.push(d);
      }
      await dua[0].tombol('Ya, tandai selesai').click();
      await expect(dua[0].toast('Tiket selesai')).toBeVisible();
      await dua[1].tombol('Ya, tandai selesai').click();
      await expect(dua[1].toast('Tinjauan gagal disimpan')).toContainText(
        'hanya tiket berstatus baru yang bisa ditinjau'
      );
    }
  );

  test(
    'DAPODIK-NEG-04 membatalkan tiket salah kirim',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const tiket = await buatTiket(api, 'operator');
      const alasan = unik('Salah jenis layanan');
      const d = new HalamanDapodik(await masuk('operator'));
      await d.page.goto(`/dashboard/dapodik/${tiket.id}`);
      await d.tombol('Batalkan tiket').click();
      const dialog = d.dialog('Batalkan tiket ini?');
      await dialog.getByRole('button', { name: 'Ya, batalkan tiket' }).click();
      await expect(dialog.getByText('Alasan pembatalan wajib diisi.')).toBeVisible();
      await d.isian('Alasan pembatalan', dialog).fill(alasan);
      await dialog.getByRole('button', { name: 'Ya, batalkan tiket' }).click();
      await expect(d.toast('Tiket dibatalkan')).toContainText(tiket.nomor);
      await expect(d.page.getByText(alasan)).toBeVisible();
      await expect(d.tombol('Batalkan tiket')).toHaveCount(0);

      const staf = new HalamanDapodik(await masuk('staf'));
      await staf.page.goto(`/dashboard/dapodik/${tiket.id}`);
      await expect(staf.page.getByText('Tiket dibatalkan sekolah')).toBeVisible();
      await expect(staf.isian('Catatan penyelesaian')).toHaveCount(0);

      // Tiket yang menunggu info tambahan bisa dibatalkan, yang selesai tidak.
      const info = await buatTiket(api, 'operator');
      await tinjauTiket(api, 'staf', info.id, 'perlu_info_tambahan');
      const batal = await api.ok('operator', 'POST', `/api/dapodik/${info.id}/batalkan`, {
        json: { alasan }
      });
      expect(batal.status).toBe('dibatalkan');
      const selesai = await buatTiket(api, 'operator');
      await tinjauTiket(api, 'staf', selesai.id, 'selesai');
      await api.gagal('operator', 409, 'POST', `/api/dapodik/${selesai.id}/batalkan`, {
        json: { alasan }
      });
    }
  );

  test('DAPODIK-NEG-05 NIK utuh di respons API', { tag: '@api' }, async ({ api }) => {
    const nik = digitUnik(16);
    const tiket = await api.ok('operator', 'POST', '/api/dapodik', {
      form: {
        jenis: 'revisi_akun_operator',
        uraian: 'Uji NIK.',
        isian: JSON.stringify({
          nama_operator_lama: 'Lama',
          nama_operator_baru: 'Baru',
          nik_operator_baru: nik,
          email_operator_baru: 'baru@teralur.test'
        }),
        lampiran: [pdf('sk.pdf'), pdf('surat.pdf')]
      }
    });
    const res = await api.kirim('pimpinan', 'GET', `/api/dapodik/${tiket.id}`);
    expect(res.status()).toBe(200);
    const isi = await res.text();
    expect(isi).not.toContain(nik);
    expect(isi).toContain(nikTersamar(nik));
    // Staf Sudin membutuhkan NIK utuh untuk memproses tiket.
    const staf = await api.ok('staf', 'GET', `/api/dapodik/${tiket.id}`);
    expect(staf.isian.nik_operator_baru).toBe(nik);
  });

  test(
    'DAPODIK-BND-01 isian 1.000/1.001 dan uraian 2.000/2.001 karakter',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      expect((await kirimLainnya(api, 1000, 2000)).status()).toBe(201);
      for (const [isi, uraian] of [
        [1001, 10],
        [10, 2001]
      ])
        expect((await kirimLainnya(api, isi, uraian)).status()).toBe(400);

      const guru = await api.guru(JS, { nama: unik('Aaa Uji Batas') });
      const op = await buatOperator(api, JS);
      const d = new HalamanDapodik(await masuk(op.sesi));
      await d.bukaForm('perbaikan_data_ptk');
      // Uraian dibatasi isiannya sendiri.
      await d.isian('Uraian permintaan').fill('u'.repeat(2001));
      await expect(d.isian('Uraian permintaan')).toHaveValue('u'.repeat(2000));
      await d.pilih(d.isian('PTK'), new RegExp(guru.nama));
      await d.isian('Data yang diperbaiki').fill('i'.repeat(1001));
      await d.kirim.click();
      // Boleh dicegah di isian atau ditolak dengan pesan Indonesia.
      await expect(d.page.getByText(/maks(imal)?\.? 1\.?000|terlalu panjang/i).first()).toBeVisible(
        { timeout: 5000 }
      );
    }
  );

  test('DAPODIK-BND-02 PTK urutan ke-101', { tag: '@regression' }, async ({ api, masuk }) => {
    test.setTimeout(180_000);
    const op = await buatOperator(api, JS);
    const daftar = async (per_page: number, page = 1) =>
      (await api.kirim(op.sesi, 'GET', '/api/pendidik', { query: { per_page, page } })).json();
    const ada = (await daftar(1)).pagination.total as number;
    for (let i = ada; i < 101; i++) await api.guru(JS);
    const akhir = await api.guru(JS, { nama: unik('Zzz Uji PTK') });
    // Sekolah ini memang punya lebih dari 100 guru.
    const satu = await daftar(100);
    expect(satu.data).toHaveLength(100);
    expect(satu.pagination.total).toBeGreaterThan(100);

    const d = new HalamanDapodik(await masuk(op.sesi));
    await d.bukaForm('perbaikan_data_ptk');
    await d.isian('PTK').click();
    const opsi = d.page.getByRole('option');
    // Sedikitnya 100 guru ditambah pilihan kosong.
    await expect.poll(() => opsi.count()).toBeGreaterThan(100);
    await expect(opsi.filter({ hasText: akhir.nama })).toHaveCount(1, { timeout: 5000 });
  });

  test('DAPODIK-BND-03 tenggat tiket masuk Jumat', { tag: '@api' }, async ({ api }) => {
    const hari = new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: 'Asia/Jakarta'
    });
    // Tenggat dihitung dari jam server; 3 hari kerja melewati akhir pekan pada Rabu–Jumat.
    test.skip(
      !['Wed', 'Thu', 'Fri'].includes(hari),
      'butuh jam server: hanya berlaku Rabu sampai Jumat'
    );
    const tiket = await buatTiket(api, 'operator');
    expect(tiket.tenggat.slice(0, 10)).toBe(hariKerja(3));
  });

  test(
    'DAPODIK-A11Y-01 pilihan jenis layanan dengan keyboard',
    { tag: '@regression' },
    async ({ masuk }) => {
      const d = new HalamanDapodik(await masuk('operator'));
      await d.bukaLayanan();
      const pertama = d.radio(/^Pergantian/);
      await expect(pertama).toHaveAttribute('aria-checked', 'true');
      await pertama.focus();
      await d.page.keyboard.press('ArrowRight');
      const kedua = d.radio(/^Autentikasi/);
      await expect(kedua).toHaveAttribute('aria-checked', 'true', { timeout: 3000 });
      await d.tombol('Lanjut isi formulir').press('Enter');
      await expect(d.page).toHaveURL(/layanan=autentikasi/);
    }
  );

  test(
    'DAPODIK-POS-21 staf menambah layanan baru untuk sekolah',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const label = unik('Layanan Dinas');
      const staf = new HalamanDapodik(await masuk('staf'));
      await staf.bukaAntrean();
      await staf.tombol('Kelola layanan').click();
      await staf.tombol('Tambah layanan').click();
      await staf.isian('Nama layanan', staf.dialog()).fill(label);
      await staf.tombol('Simpan layanan').click();
      await expect(staf.toast('Layanan tersimpan')).toBeVisible();
      const semua = await api.ok('staf', 'GET', '/api/dapodik/layanan');
      const { kode } = semua.find((l: { label: string }) => l.label === label);

      const op = new HalamanDapodik(await masuk('operator'));
      await op.bukaLayanan();
      await op.radio(new RegExp(label)).click();
      await op.tombol('Lanjut isi formulir').click();
      await op.isian('Uraian permintaan').fill('Uji layanan baru');
      await op.kirim.click();
      await expect(op.toast('Tiket terkirim')).toBeVisible();
      await expect(op.page.getByText(label).first()).toBeVisible();

      // Layanan nonaktif hilang dari menu sekolah dan ditolak server.
      await api.ok('staf', 'PUT', `/api/dapodik/layanan/${kode}`, {
        json: { label, deskripsi: '', aktif: false }
      });
      await op.bukaLayanan();
      await expect(op.radio(/^Lainnya/)).toBeVisible();
      await expect(op.radio(new RegExp(label))).toHaveCount(0);
      await api.gagal('operator', 400, 'POST', '/api/dapodik', {
        form: { jenis: kode, uraian: 'x' }
      });
    }
  );
});
