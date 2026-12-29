import { HalamanAkun } from '../pages/akun';
import { HalamanMasuk } from '../pages/masuk';
import { NPSN, digitUnik, nipUnik, unik } from '../support/data';
import { buatStaf } from '../support/navigasi';
import { expect, test } from '../support/test';

test.describe('Kelola Akun', () => {
  test(
    'AKUN-POS-01 admin membuat akun operator',
    { tag: '@regression' },
    async ({ masuk, page }) => {
      const kode = digitUnik(10);
      const a = { nama: unik('Operator Layar'), user: `op.${kode}`, sandi: `Sandi${kode}` };
      const k = new HalamanAkun(await masuk('admin'));
      await k.bukaAkun();
      await k.tombol('Tambah akun').click();
      const d = k.dialogTambah;
      await k.isian('Nama lengkap', d).fill(a.nama);
      await k.isian('Nama pengguna', d).fill(a.user);
      await k.isian('Email dinas', d).fill(`${a.user}@teralur.test`);
      await k.pilih(k.isian('Peran', d), 'Operator Sekolah');
      await k.pilih(k.isian('Sekolah', d), 'SMP Negeri 45 Jakarta');
      await k.isian('Kata sandi awal', d).fill(a.sandi);
      await k.tombol('Buat akun').click();
      await expect(k.toast('Akun dibuat')).toContainText('Operator Sekolah');

      const m = new HalamanMasuk(page);
      await m.bukaMasuk();
      await m.masuk(a.user, a.sandi);
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByText('Operator Sekolah').first()).toBeVisible();
    }
  );

  test(
    'AKUN-POS-02 atur ulang kata sandi pengguna',
    { tag: '@destructive' },
    async ({ api, masuk }) => {
      const a = await api.akun('staf_sudin', {
        sudin_id: (await buatStaf(api, NPSN.smpn45)).akun.sudin_id
      });
      const sesi = await api.login(a.email, a.password);
      const baru = `Baru${a.password}`;
      const k = new HalamanAkun(await masuk('admin'));
      await k.bukaAkun();
      await k.kelola(a.name, 'Atur ulang kata sandi');
      await k.isian('Kata sandi baru', k.dialogSandi).fill(baru);
      await k.isian('Ulangi kata sandi baru', k.dialogSandi).fill(baru);
      await k.tombol('Atur ulang').click();
      await expect(k.toast('Kata sandi diatur ulang')).toBeVisible();
      await api.gagal(null, 401, 'POST', '/api/auth/login', {
        json: { email: a.email, password: a.password }
      });
      await api.login(a.email, baru);
      const res = await api.kirim(null, 'POST', '/api/auth/refresh', {
        json: { refresh_token: sesi.refresh_token }
      });
      expect(res.ok()).toBe(false);
    }
  );

  test(
    'AKUN-POS-03 nonaktifkan lalu aktifkan kembali',
    { tag: '@destructive' },
    async ({ api, masuk }) => {
      const a = await api.akun('admin');
      const sesi = await api.login(a.email, a.password);
      await api.ok(sesi, 'GET', '/api/user/me');
      const k = new HalamanAkun(await masuk('admin'));
      await k.bukaAkun();
      await k.kelola(a.name, 'Nonaktifkan');
      await k.tombol('Ya, nonaktifkan').click();
      await expect(k.toast('Akun dinonaktifkan')).toBeVisible();
      const res = await api.kirim(sesi, 'GET', '/api/user/me');
      expect([401, 403]).toContain(res.status());

      await k.kelola(a.name, 'Ubah akun');
      await k.centang(/Akun aktif/).click();
      await k.tombol('Simpan perubahan').click();
      await expect(k.toast('Akun disimpan')).toBeVisible();
      await api.login(a.email, a.password);
    }
  );

  test(
    'AKUN-NEG-01 email atau nama pengguna terpakai',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const a = await api.akun('admin');
      const lain = `lain.${digitUnik(10)}`;
      const k = new HalamanAkun(await masuk('admin'));
      await k.bukaAkun();
      await k.tombol('Tambah akun').click();
      const d = k.dialogTambah;
      await k.isian('Nama lengkap', d).fill(unik('Akun Kembar'));
      await k.pilih(k.isian('Peran', d), 'Admin Sudin');
      await k.isian('Kata sandi awal', d).fill('Sandi12345');
      await k.isian('Nama pengguna', d).fill(lain);
      await k.isian('Email dinas', d).fill(a.email);
      await k.tombol('Buat akun').click();
      await expect(k.toast('email sudah dipakai akun lain')).toBeVisible();
      await k.isian('Email dinas', d).fill(`${lain}@teralur.test`);
      await k.isian('Nama pengguna', d).fill(a.username);
      await k.tombol('Buat akun').click();
      await expect(k.toast('username sudah dipakai akun lain')).toBeVisible();
    }
  );

  test('AKUN-NEG-02 staf mengelola akun pimpinan atau admin', { tag: '@api' }, async ({ api }) => {
    const { akun, sesi: staf } = await buatStaf(api, NPSN.smpn45);
    // Akun admin tidak ber-Sudin, jadi bagi staf tidak terlihat sama sekali (404).
    for (const [role, status] of [
      ['pimpinan', 403],
      ['admin', 404]
    ] as const) {
      const a = await api.akun(role, role === 'pimpinan' ? { sudin_id: akun.sudin_id } : {});
      const awal = await api.ok('admin', 'GET', `/api/akun/${a.id}`);
      await api.gagal(staf, status, 'PUT', `/api/akun/${a.id}`, {
        json: {
          name: 'Diubah Staf',
          email: a.email,
          role: 'staf_sudin',
          is_aktif: false
        }
      });
      await api.gagal(staf, status, 'DELETE', `/api/akun/${a.id}`);
      await api.gagal(staf, status, 'PUT', `/api/akun/${a.id}/password`, {
        json: { password_baru: 'SandiBaru123' }
      });
      expect(await api.ok('admin', 'GET', `/api/akun/${a.id}`)).toEqual(awal);
      await api.login(a.email, a.password);
    }
  });

  test('AKUN-NEG-03 staf menaikkan peran menjadi admin', { tag: '@api' }, async ({ api }) => {
    const { akun } = await buatStaf(api, NPSN.smpn45);
    const kode = nipUnik('9').slice(0, 10);
    const pesan = 'Anda tidak boleh mengelola akun dengan peran admin';
    const badan = { name: 'Naik Peran', email: `naik.${kode}@teralur.test`, role: 'admin' };
    expect(
      await api.gagal('staf', 403, 'POST', '/api/akun', {
        json: { ...badan, password: 'Sandi12345' }
      })
    ).toBe(pesan);
    expect(
      await api.gagal('staf', 403, 'PUT', `/api/akun/${akun.id}`, {
        json: { ...badan, email: akun.email, is_aktif: true }
      })
    ).toBe(pesan);
    expect((await api.ok('admin', 'GET', `/api/akun/${akun.id}`)).role).toBe('staf_sudin');
  });

  test('AKUN-NEG-04 menonaktifkan akun sendiri', { tag: '@api' }, async ({ api }) => {
    const a = await api.akun('admin');
    const sesi = await api.login(a.email, a.password);
    expect(await api.gagal(sesi, 400, 'DELETE', `/api/akun/${a.id}`)).toBe(
      'tidak bisa menonaktifkan akun sendiri'
    );
    await api.ok(sesi, 'GET', '/api/user/me');
  });

  test('AKUN-NEG-05 operator tanpa sekolah', { tag: '@regression' }, async ({ masuk }) => {
    const k = new HalamanAkun(await masuk('admin'));
    let kirim = 0;
    k.page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().endsWith('/api/akun')) kirim++;
    });
    await k.bukaAkun();
    await k.tombol('Tambah akun').click();
    await k.pilih(k.isian('Peran', k.dialogTambah), 'Operator Sekolah');
    await k.tombol('Buat akun').click();
    await expect(k.dialogTambah.getByText('Pilih sekolah.')).toBeVisible();
    expect(kirim).toBe(0);
  });

  test('AKUN-NEG-06 pencarian akun dengan NIP', { tag: '@regression' }, async ({ api, masuk }) => {
    const nip = nipUnik();
    const a = await api.akun('admin', { nip });
    const k = new HalamanAkun(await masuk('admin'));
    await k.bukaAkun();
    await k.cari.fill(a.name);
    await expect(k.baris(a.name)).toBeVisible();
    await k.cari.fill(nip);
    await expect(k.page).toHaveURL(new RegExp(`search=${nip}`));
    await expect(k.baris(a.name)).toBeVisible({ timeout: 5000 });
  });

  test(
    'AKUN-BND-01 nama pengguna 2, 3, 50, 51 karakter',
    { tag: '@regression' },
    async ({ masuk }) => {
      const k = new HalamanAkun(await masuk('admin'));
      await k.bukaAkun();
      await k.tombol('Tambah akun').click();
      const d = k.dialogTambah;
      const pesan = d.getByText('Huruf kecil, angka, titik, atau garis bawah (3–50 karakter).');
      // Isian lain sengaja kosong supaya tidak ada akun yang benar-benar dibuat.
      for (const [nilai, ditolak] of [
        ['ab', true],
        ['abc', false],
        ['a'.repeat(50), false],
        ['a'.repeat(51), true],
        ['Huruf.Besar', true],
        ['pakai spasi', true],
        ['ok_1.ok', false]
      ] as const) {
        await k.isian('Nama pengguna', d).fill(nilai);
        await k.tombol('Buat akun').click();
        await expect(d.getByText('Isi nama lengkap.')).toBeVisible();
        await expect(pesan, `"${nilai}"`).toHaveCount(ditolak ? 1 : 0);
      }
    }
  );

  test(
    'AKUN-POS-03 isian terisi dari data guru',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45, { email: `guru.${digitUnik(8)}@teralur.test` });
      const k = new HalamanAkun(await masuk('admin'));
      await k.bukaAkun();
      await k.tombol('Tambah akun').click();
      const d = k.dialogTambah;
      await k.isian('Nama lengkap', d).fill(guru.nama);
      await k.opsi(new RegExp(guru.nama)).click();
      await expect(k.isian('Nama lengkap', d)).toHaveValue(guru.nama);
      await expect(k.isian('NIP', d)).toHaveValue(guru.nip);
      await expect(k.isian('Email dinas', d)).toHaveValue(guru.email);
      await expect(k.isian('Sekolah', d)).toContainText('SMP Negeri 45 Jakarta');
    }
  );

  // Wilayah Jakarta Selatan, supaya sekolah uji spec lain tidak ikut dibuatkan akun.
  test('AKUN-POS-30 akun operator untuk semua sekolah', { tag: '@api' }, async ({ api }) => {
    const npsn = digitUnik(8);
    await api.ok('stafJs', 'POST', '/api/sekolah', {
      json: { npsn, nama: unik('SLB Uji'), jenjang: 'SLB' }
    });
    const akun = await api.ok('stafJs', 'POST', '/api/akun/operator-massal');
    const a = akun.find((x: { npsn: string }) => x.npsn === npsn);
    expect(a.username).toBe(`operator.${npsn}`);
    expect((await api.login(a.username, a.password)).role).toBe('operator_sekolah');
    // Sekolah yang sudah punya operator dilewati.
    expect(await api.gagal('stafJs', 400, 'POST', '/api/akun/operator-massal')).toContain(
      'sudah punya akun operator'
    );
  });
});
