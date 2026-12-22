import { HalamanProfil } from '../pages/profil';
import type { Api } from '../support/api';
import { NPSN, unik } from '../support/data';
import { JS, buatOperator, buatStaf } from '../support/navigasi';
import { expect, test } from '../support/test';

/** Kontak Sudin Jakarta Selatan tidak dipakai spec lain; nilai awalnya tetap dipulihkan. */
async function kontakJs(api: Api) {
  const [s] = await api.ok('admin', 'GET', '/api/sekolah', { query: { search: JS } });
  const awal = {
    kontak_unit: s.sudin.kontak_unit ?? '',
    kontak_telepon: s.sudin.kontak_telepon ?? '',
    kontak_email: s.sudin.kontak_email ?? '',
    jam_layanan: s.sudin.jam_layanan ?? ''
  };
  const path = `/api/sudin/${s.sudin_id}/kontak`;
  return { path, awal, pulihkan: () => api.ok('admin', 'PUT', path, { json: awal }) };
}

test.describe('Profil & Bantuan', () => {
  // Dua test di bawah mengubah kontak Sudin yang sama.
  test.describe.configure({ mode: 'default' });

  test('PROF-POS-01 lihat profil', { tag: '@regression' }, async ({ api, masuk }) => {
    const staf = await buatStaf(api, NPSN.smpn45);
    const s = new HalamanProfil(await masuk(staf.sesi));
    await s.bukaProfil('Kelola Profil Akun');
    await expect(s.page.getByText('Hanya-baca')).toBeVisible();
    for (const [label, nilai] of [
      ['Nama lengkap', staf.akun.name],
      ['Email dinas', staf.akun.email],
      ['Nama pengguna', staf.akun.username]
    ]) {
      const isian = s.page.locator(
        `p:text-is("${label}") + div input, p:text-is("${label}") + input`
      );
      await expect(isian).toHaveValue(nilai);
      await expect(isian).toBeDisabled();
    }

    const op = await buatOperator(api, NPSN.smpn45, { telp_number: '081234564471' });
    const o = new HalamanProfil(await masuk(op.sesi));
    await o.bukaProfil('Profil akun sekolah');
    await expect(o.nilai('Nomor ponsel')).toHaveText('0812 •••• 4471');
    await expect(o.nilai('NPSN')).toHaveText(NPSN.smpn45);
    await expect(o.nilai('Nama sekolah')).toHaveText('SMP Negeri 45 Jakarta');
    await expect(o.page.getByText('081234564471')).toHaveCount(0);
  });

  test('PROF-POS-02 ganti kata sandi', { tag: '@destructive' }, async ({ api, masuk }) => {
    const a = await api.akun('admin');
    const baru = `Baru${a.password}`;
    const p = new HalamanProfil(await masuk(await api.login(a.email, a.password)));
    await p.bukaProfil('Kelola Profil Akun');
    await p.gantiSandi(a.password, baru);
    await expect(p.toast('Kata sandi diganti')).toBeVisible();
    await expect(p.page).toHaveURL(/\/auth\/sign-in/);
    await p.page.getByLabel('Nama pengguna').fill(a.username);
    await p.page.getByRole('textbox', { name: 'Kata sandi' }).fill(baru);
    await p.tombol('Masuk').click();
    await expect(p.page).toHaveURL(/\/dashboard$/);
    await api.gagal(null, 401, 'POST', '/api/auth/login', {
      json: { email: a.email, password: a.password }
    });
  });

  test('PROF-POS-03 keluarkan semua sesi lain', { tag: '@destructive' }, async ({ api, masuk }) => {
    const a = await api.akun('admin');
    const ini = await api.login(a.email, a.password);
    const lain = await api.login(a.email, a.password);
    const p = new HalamanProfil(await masuk(ini));
    await p.bukaProfil('Kelola Profil Akun');
    await p.tombol(/Keluarkan semua sesi lain/).click();
    await p
      .dialog('Keluarkan semua sesi lain?')
      .getByRole('button', { name: 'Ya, keluarkan sesi lain' })
      .click();
    await expect(p.toast('Sesi lain dikeluarkan')).toBeVisible();
    const res = await api.kirim(null, 'POST', '/api/auth/refresh', {
      json: { refresh_token: lain.refresh_token }
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
    expect(res.status()).toBeLessThan(500);
    await api.ok(ini, 'GET', '/api/user/me');
  });

  test('PROF-POS-04 staf mengubah kontak Sudin', { tag: '@regression' }, async ({ api, masuk }) => {
    const kontak = await kontakJs(api);
    const unit = unik('Subbag Uji');
    try {
      const s = new HalamanProfil(await masuk('stafJs'));
      await s.bukaBantuan();
      await s.tombol('Ubah').click();
      await s.isian('Unit layanan', s.dialogKontak).fill(unit);
      await s.isian('Telepon', s.dialogKontak).fill('(021) 5550 1234');
      await s.tombol('Simpan kontak').click();
      await expect(s.toast('Kontak Sudin disimpan')).toBeVisible();
      await expect(s.page.getByText(unit)).toBeVisible();

      const op = await buatOperator(api, JS);
      const o = new HalamanProfil(await masuk(op.sesi));
      await o.bukaBantuan();
      await expect(o.page.getByText(unit)).toBeVisible();
      await expect(o.page.getByText('(021) 5550 1234')).toBeVisible();
      await expect(o.tombol('Ubah')).toHaveCount(0);
    } finally {
      await kontak.pulihkan();
    }
  });

  test('PROF-NEG-01 kata sandi saat ini salah', { tag: '@regression' }, async ({ api, masuk }) => {
    const a = await api.akun('admin');
    const p = new HalamanProfil(await masuk(await api.login(a.email, a.password)));
    await p.bukaProfil('Kelola Profil Akun');
    await p.gantiSandi('bukan-sandinya-1', 'SandiBaru123');
    await expect(p.toast('Gagal mengganti kata sandi')).toContainText('password lama salah');
    await expect(p.page).toHaveURL(/\/dashboard\/profil/);
    await api.login(a.email, a.password);
  });

  test(
    'PROF-NEG-02 kata sandi baru tidak memenuhi aturan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const a = await api.akun('admin');
      const p = new HalamanProfil(await masuk(await api.login(a.email, a.password)));
      let kirim = 0;
      p.page.on('request', (r) => {
        if (r.method() === 'PUT' && r.url().endsWith('/api/user/me/password')) kirim++;
      });
      await p.bukaProfil('Kelola Profil Akun');
      await p.gantiSandi(a.password, 'tanpaangka');
      await expect(p.page.getByText('Gabungkan huruf dan angka.')).toBeVisible();
      await p.gantiSandi(a.password, a.password);
      await expect(p.page.getByText('Harus beda dari kata sandi lama.')).toBeVisible();
      await p.gantiSandi(a.password, 'SandiBaru123', 'SandiBaru124');
      await expect(p.page.getByText('Tidak sama dengan kata sandi baru.')).toBeVisible();
      expect(kirim).toBe(0);
    }
  );

  test('PROF-BND-01 panjang kata sandi 7, 8, 72, 73', { tag: '@api' }, async ({ api }) => {
    for (const [panjang, status] of [
      [7, 400],
      [8, 200],
      [72, 200],
      [73, 400]
    ]) {
      const a = await api.akun('admin');
      const res = await api.kirim(
        await api.login(a.email, a.password),
        'PUT',
        '/api/user/me/password',
        {
          json: { password_lama: a.password, password_baru: 'a1'.padEnd(panjang, 'x') }
        }
      );
      expect(res.status(), `panjang ${panjang}`).toBe(status);
    }
  });

  test(
    'PROF-BND-02 kontak Sudin pada batas karakter',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const kontak = await kontakJs(api);
      try {
        const p = new HalamanProfil(await masuk('stafJs'));
        await p.bukaBantuan();
        await p.tombol('Ubah').click();
        const d = p.dialogKontak;
        const isi = async (lebih: number) => {
          await p.isian('Unit layanan', d).fill('u'.repeat(150 + lebih));
          await p.isian('Telepon', d).fill('1'.repeat(30 + lebih));
          await p.isian('Jam layanan', d).fill('j'.repeat(100 + lebih));
          await p.tombol('Simpan kontak').click();
        };
        await isi(1);
        for (const n of [150, 30, 100])
          await expect(d.getByText(`Maksimal ${n} karakter.`)).toBeVisible();
        await isi(0);
        await expect(p.toast('Kontak Sudin disimpan')).toBeVisible();
      } finally {
        await kontak.pulihkan();
      }
    }
  );
});
