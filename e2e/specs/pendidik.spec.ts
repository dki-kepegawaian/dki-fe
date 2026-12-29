import { readFile } from 'node:fs/promises';
import { HalamanPendidik } from '../pages/pendidik';
import { xlsx } from '../support/anjab';
import { NPSN, digitUnik, nipUnik, unik } from '../support/data';
import { badanGuru, buatArsip } from '../support/navigasi';
import { expect, test } from '../support/test';

const KOLOM_IMPOR = [
  'NPSN',
  'Nama',
  'Status Kepegawaian',
  'NIP',
  'Jabatan',
  'NIK',
  'NUPTK',
  'NRK',
  'NIKKI',
  'Tanggal Lahir',
  'Golongan',
  'Pangkat',
  'TMT CPNS',
  'TMT Golongan',
  'Jabatan Dapodik',
  'Program Studi',
  'Sertifikasi',
  'Email',
  'Telepon',
  'Alamat Domisili',
  'Kota Domisili'
];

test.describe('Data Pendidik', () => {
  test('GURU-POS-01 staf menambah guru', { tag: '@sanity' }, async ({ masuk }) => {
    const nama = unik('Guru Layar');
    const nip = nipUnik();
    const p = new HalamanPendidik(await masuk('staf'));
    await p.bukaDaftar();
    await p.bukaTambah();
    const d = p.dialogTambah;
    await p.isian('Nama lengkap', d).fill(nama);
    await p.isian('NIP', d).fill(nip);
    await p.pilih(p.isian('Status kepegawaian', d), 'PNS');
    await p.pilih(p.isian('Sekolah', d), 'SMP Negeri 45 Jakarta · Kebon Jeruk');
    await p.simpanBaru();
    await expect(p.toast('Pendidik ditambahkan')).toBeVisible();
    await p.cari.fill(nama);
    await expect(p.baris(nama)).toBeVisible();
  });

  test('GURU-POS-02 staf mengubah guru', { tag: '@regression' }, async ({ api, masuk }) => {
    const g = await api.guru(NPSN.smpn45);
    const p = new HalamanPendidik(await masuk('staf'));
    await p.buka(`/dashboard/pendidik/${g.id}`, g.nama);
    await p.tombol('Ubah data').click();
    await p.isian('Golongan', p.dialogUbah).fill('III/b');
    await p.tombol('Simpan perubahan').click();
    await expect(p.toast('Data pendidik disimpan')).toBeVisible();
    await expect(p.nilai('Golongan')).toHaveText('III/b');
  });

  test(
    'GURU-POS-03 guru pindah sekolah membawa arsip',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const g = await api.guru(NPSN.smpn45);
      const arsip = await buatArsip(api, 'operator', g.id);
      await api.ok('operator', 'GET', `/api/arsip/${arsip.id}`);

      const p = new HalamanPendidik(await masuk('staf'));
      await p.buka(`/dashboard/pendidik/${g.id}`, g.nama);
      await p.tombol('Ubah data').click();
      await p.pilih(p.isian('Sekolah', p.dialogUbah), 'SD Negeri Rawa Buaya 09 · Cengkareng');
      await p.tombol('Simpan perubahan').click();
      await expect(p.toast('Data pendidik disimpan')).toBeVisible();

      await api.gagal('operator', 404, 'GET', `/api/arsip/${arsip.id}`);
      await api.gagal('operator', 404, 'GET', `/api/arsip/${arsip.id}/unduh`);
      await api.ok('operatorSd', 'GET', `/api/arsip/${arsip.id}`);
      expect((await api.kirim('operatorSd', 'GET', `/api/arsip/${arsip.id}/unduh`)).status()).toBe(
        200
      );
      const b = await masuk('operatorSd');
      await b.goto(`/dashboard/arsip/${arsip.id}`);
      await expect(b.getByRole('main').getByText(arsip.jenis_dokumen).first()).toBeVisible();
    }
  );

  test('GURU-POS-04 cari dan saring guru', { tag: '@regression' }, async ({ api, masuk }) => {
    const nama = unik('Saringan');
    const pns = await api.guru(NPSN.smpn45, { nama: `${nama} A` });
    const pppk = await api.guru(NPSN.smpn45, {
      nama: `${nama} B`,
      status_kepegawaian: 'PPPK',
      golongan: 'IX'
    });
    const p = new HalamanPendidik(await masuk('staf'));
    await p.bukaDaftar();
    await p.cari.fill(nama);
    await expect(p.baris(pns.nama)).toBeVisible();
    await expect(p.baris(pppk.nama)).toBeVisible();

    await p.saring('Status', /^PPPK\s*\d+$/);
    await expect(p.baris(pppk.nama)).toBeVisible();
    await expect(p.baris(pns.nama)).toHaveCount(0);

    await p.saring('Status', /^Semua/);
    await p.cari.fill(pns.nip.slice(0, 15));
    await expect(p.baris(pns.nama)).toBeVisible();
    await expect(p.baris(pppk.nama)).toHaveCount(0);

    // "Hapus saringan" hanya ada saat hasil kosong.
    await p.saring('Status', /^KKI/);
    await p.tombol('Hapus saringan').click();
    await expect(p.cari).toHaveValue('');
    await expect(p.page).not.toHaveURL(/search=|status=/);
    await expect(p.saringan('Status')).toContainText('Semua');
  });

  test('GURU-NEG-01 NIP sudah dipakai', { tag: '@regression' }, async ({ api, masuk }) => {
    const g = await api.guru(NPSN.smpn45);
    const p = new HalamanPendidik(await masuk('staf'));
    await p.bukaDaftar();
    await p.bukaTambah();
    const d = p.dialogTambah;
    await p.isian('Nama lengkap', d).fill(unik('Guru Kembar'));
    await p.isian('NIP', d).fill(g.nip);
    await p.pilih(p.isian('Sekolah', d), 'SMP Negeri 45 Jakarta · Kebon Jeruk');
    await p.simpanBaru();
    await expect(p.toast('Gagal menyimpan pendidik')).toContainText('NIP sudah terdaftar');
    await expect(d).toBeVisible();
  });

  test(
    'GURU-NEG-02 format NIP, NIK, NUPTK, email salah',
    { tag: '@regression' },
    async ({ masuk }) => {
      const p = new HalamanPendidik(await masuk('staf'));
      let kirim = 0;
      p.page.on('request', (r) => {
        if (r.method() === 'POST' && r.url().endsWith('/api/pendidik')) kirim++;
      });
      await p.bukaDaftar();
      await p.bukaTambah();
      const d = p.dialogTambah;
      for (const [label, nilai] of [
        ['Nama lengkap', unik('Guru Salah')],
        ['NIP', '12ab'],
        ['NIK', 'abc'],
        ['NUPTK', '123'],
        ['Email', 'salah@tanpa']
      ])
        await p.isian(label, d).fill(nilai);
      await p.simpanBaru();
      for (const pesan of [
        'NIP 18 digit angka.',
        'NIK 16 digit angka.',
        'NUPTK 16 digit angka.',
        'Format email belum benar.',
        'Pilih sekolah.'
      ])
        await expect(d.getByText(pesan)).toBeVisible();
      expect(kirim).toBe(0);
    }
  );

  test(
    'GURU-NEG-03 operator tidak bisa menambah atau mengubah guru',
    { tag: '@api' },
    async ({ api, masuk }) => {
      const g = await api.guru(NPSN.smpn45);
      const p = new HalamanPendidik(await masuk('operator'));
      await p.buka('/dashboard/pendidik', 'Data guru sekolah');
      await expect(p.tombol('Tambah pendidik')).toHaveCount(0);
      await p.buka(`/dashboard/pendidik/${g.id}`, g.nama);
      await expect(p.tombol('Ubah data')).toHaveCount(0);
      const badan = badanGuru(g, { sekolah_id: await api.sekolahId(NPSN.smpn45), nama: 'Diubah' });
      await api.gagal('operator', 403, 'POST', '/api/pendidik', {
        json: { ...badan, nip: nipUnik() }
      });
      await api.gagal('operator', 403, 'PUT', `/api/pendidik/${g.id}`, { json: badan });
      expect((await api.ok('admin', 'GET', `/api/pendidik/${g.id}`)).nama).toBe(g.nama);
    }
  );

  test(
    'GURU-NEG-04 NIK tidak dikirim utuh ke peran yang tidak perlu',
    { tag: '@api' },
    async ({ api }) => {
      const nik = digitUnik(16);
      const g = await api.guru(NPSN.smpn45, { nik });
      expect((await api.ok('staf', 'GET', `/api/pendidik/${g.id}`)).nik).toBe(nik);
      const res = await api.kirim('pimpinan', 'GET', `/api/pendidik/${g.id}`);
      expect(res.status()).toBe(200);
      expect(await res.text()).not.toContain(nik);
    }
  );

  test(
    'GURU-BND-01 panjang NIP 17, 18, 19 dan NIK 15, 16, 17',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = new HalamanPendidik(await masuk('staf'));
      await p.bukaDaftar();
      await p.bukaTambah();
      const d = p.dialogTambah;
      const nip = p.isian('NIP', d);
      const nik = p.isian('NIK', d);
      await nip.fill(digitUnik(17));
      await nik.fill(digitUnik(15));
      await p.simpanBaru();
      await expect(d.getByText('NIP 18 digit angka.')).toBeVisible();
      await expect(d.getByText('NIK 16 digit angka.')).toBeVisible();
      // Lebih satu digit tidak bisa diketik.
      for (const [isian, max] of [
        [nip, 18],
        [nik, 16]
      ] as const) {
        await isian.clear();
        await isian.pressSequentially(digitUnik(max + 1));
        await expect(isian).toHaveValue(new RegExp(`^\\d{${max}}$`));
      }
      await p.simpanBaru();
      await expect(d.getByText(/(NIP|NIK) \d+ digit angka\./)).toHaveCount(0);

      // Server menolak panjang yang sama.
      const sekolah_id = await api.sekolahId(NPSN.smpn45);
      const dasar = { sekolah_id, nama: unik('Batas NIP'), status_kepegawaian: 'PNS' };
      for (const salah of [{ nip: digitUnik(19) }, { nik: digitUnik(17) }])
        await api.gagal('staf', 400, 'POST', '/api/pendidik', { json: { ...dasar, ...salah } });
    }
  );

  test('GURU-BND-02 guru tanpa NIP (KKI)', { tag: '@regression' }, async ({ masuk }) => {
    const nama = unik('Guru KKI');
    const p = new HalamanPendidik(await masuk('staf'));
    await p.bukaDaftar();
    await p.bukaTambah();
    const d = p.dialogTambah;
    await p.isian('Nama lengkap', d).fill(nama);
    await p.pilih(p.isian('Status kepegawaian', d), 'KKI');
    await p.pilih(p.isian('Sekolah', d), 'SMP Negeri 45 Jakarta · Kebon Jeruk');
    await p.simpanBaru();
    await expect(p.toast('Pendidik ditambahkan')).toBeVisible();
    await p.cari.fill(nama);
    await expect(p.baris(nama)).toContainText('Tanpa NIP');
  });

  test('GURU-BND-03 lebih dari 100 sekolah', { tag: '@regression' }, async ({ api, masuk }) => {
    // Paginasi server dibuktikan dengan panggilan sungguhan: per_page membatasi hasil.
    const res = await api.kirim('admin', 'GET', '/api/sekolah', { query: { per_page: 1 } });
    const nyata = await res.json();
    expect(nyata.data).toHaveLength(1);
    expect(nyata.pagination.max_page).toBe(nyata.pagination.total);

    // Master sekolah tidak bisa ditambah lewat API, jadi 101 sekolah dipalsukan berhalaman.
    const semua = Array.from({ length: 101 }, (_, i) => ({
      ...nyata.data[0],
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      nama: `Sekolah Uji ${i + 1}`
    }));
    const page = await masuk('admin');
    await page.route(/\/api\/sekolah(\?|$)/, (r) => {
      const q = new URL(r.request().url()).searchParams;
      const per = Math.min(Number(q.get('per_page') ?? 10), 1000);
      const hal = Number(q.get('page') ?? 1);
      return r.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        json: {
          data: semua.slice((hal - 1) * per, hal * per),
          pagination: { page: hal, per_page: per, max_page: Math.ceil(101 / per), total: 101 }
        }
      });
    });
    const p = new HalamanPendidik(page);
    await p.bukaDaftar();
    await p.bukaTambah();
    await p.isian('Sekolah', p.dialogTambah).click();
    const pilihan = page.getByRole('option');
    await expect(pilihan.filter({ hasText: 'Sekolah Uji 100 ·' })).toHaveCount(1);
    await expect(pilihan.filter({ hasText: 'Sekolah Uji 101 ·' })).toHaveCount(1, {
      timeout: 5000
    });
  });

  test('GURU-POS-04 impor dari Excel', { tag: '@regression' }, async ({ api, masuk }) => {
    const nama = unik('Guru Impor');
    const lama = await api.guru(NPSN.smpn45);
    const p = new HalamanPendidik(await masuk('staf'));
    await p.bukaDaftar();
    await p.tombol('Impor Excel').click();
    const d = p.dialog('Impor guru dari Excel');
    const unduhan = p.page.waitForEvent('download');
    await d.getByRole('button', { name: 'Unduh templat' }).click();
    // Templat yang belum diisi terbaca, tetapi tidak ada yang disimpan.
    await d.locator('input[type=file]').setInputFiles({
      name: 'templat-guru.xlsx',
      mimeType: 'application/octet-stream',
      buffer: await readFile(await (await unduhan).path())
    });
    await expect(d.getByText('Berkas belum berisi data')).toBeVisible();
    await expect(d.getByRole('button', { name: 'Simpan guru' })).toBeDisabled();

    await d.getByRole('button', { name: /^Hapus/ }).click();
    await d.locator('input[type=file]').setInputFiles(
      xlsx({
        Guru: [
          KOLOM_IMPOR,
          [NPSN.smpn45, nama, 'KKI', '', 'Guru IPA'],
          [NPSN.smpn45, 'NIP kembar', 'PNS', lama.nip, 'Guru IPA']
        ]
      })
    );
    await expect(d.getByText('1 dari 2 baris siap disimpan')).toBeVisible();
    await d.getByRole('button', { name: 'Simpan 1 guru' }).click();
    await expect(p.toast('1 guru ditambahkan')).toBeVisible();
    await p.cari.fill(nama);
    await expect(p.baris(nama)).toContainText('KKI');
  });

  test(
    'GURU-POS-05 hanya isian yang berlaku untuk statusnya yang tampil',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const kki = await api.guru(NPSN.smpn45, {
        status_kepegawaian: 'KKI',
        nip: null,
        pangkat: '',
        golongan: ''
      });
      const pns = await api.guru(NPSN.smpn45, { tmt_cpns: '' });
      const p = new HalamanPendidik(await masuk('staf'));
      await p.buka(`/dashboard/pendidik/${kki.id}`, kki.nama);
      await expect(p.nilai('NIKKI')).toHaveText('Belum diisi');
      for (const label of ['NIP', 'NRK', 'Golongan', 'Pangkat', 'TMT CPNS', 'TMT golongan'])
        await expect(p.nilai(label)).toHaveCount(0);
      await p.buka(`/dashboard/pendidik/${pns.id}`, pns.nama);
      await expect(p.nilai('TMT CPNS')).toHaveText('Belum diisi');
      for (const label of ['NRK', 'NIKKI']) await expect(p.nilai(label)).toHaveCount(0);
      await p.tombol('Ubah data').click();
      await expect(p.isian('NIKKI', p.dialogUbah)).toHaveCount(0);
      await p.pilih(p.isian('Status kepegawaian', p.dialogUbah), 'KKI');
      await expect(p.isian('NIKKI', p.dialogUbah)).toBeVisible();
    }
  );

  test('GURU-POS-30 tendik dan kepala sekolah', { tag: '@regression' }, async ({ api, masuk }) => {
    const nama = unik('Tendik Layar');
    const p = new HalamanPendidik(await masuk('staf'));
    await p.bukaDaftar();
    await p.bukaTambah();
    const d = p.dialogTambah;
    await p.isian('Nama lengkap', d).fill(nama);
    await p.pilih(p.isian('Kategori', d), 'Tendik');
    await p.isian('NIP', d).fill(nipUnik());
    await p.pilih(p.isian('Status kepegawaian', d), 'PNS');
    await p.pilih(p.isian('Sekolah', d), 'SMP Negeri 45 Jakarta · Kebon Jeruk');
    await p.simpanBaru();
    await expect(p.toast('Pendidik ditambahkan')).toBeVisible();
    await p.cari.fill(nama);
    await p.page.getByRole('tab', { name: /^Tendik/ }).click();
    await expect(p.baris(nama)).toBeVisible();
    await p.page.getByRole('tab', { name: /^Kepala Sekolah/ }).click();
    await expect(p.baris(nama)).toHaveCount(0);

    const kepala = await api.guru(NPSN.smpn45, { kategori: 'kepala_sekolah' });
    const query = { kategori: 'kepala_sekolah', search: kepala.nip };
    expect(await api.ok('staf', 'GET', '/api/pendidik', { query })).toHaveLength(1);
  });
});
