import { Halaman } from '../pages/base';
import { NPSN, digitUnik, unik } from '../support/data';
import { buatStaf } from '../support/navigasi';
import { expect, test } from '../support/test';

// Sekolah tidak bisa dihapus. Jenjang SLB dipakai karena tidak ikut periode Anjab spec lain.
const isi = (ubah: Record<string, unknown> = {}) => ({
  npsn: digitUnik(8),
  nama: unik('SLB Uji'),
  jenjang: 'SLB',
  ...ubah
});

test.describe('Kelola Sekolah', () => {
  test(
    'SEKOLAH-POS-01 staf menambah lalu mengubah sekolah',
    { tag: '@regression' },
    async ({ masuk }) => {
      const s = isi();
      const k = new Halaman(await masuk('staf'));
      await k.buka('/dashboard');
      await k.tautan('Kelola sekolah').click();
      await expect(k.judul('Kelola sekolah')).toBeVisible();

      await k.tombol('Tambah sekolah').click();
      const d = k.dialog('Tambah sekolah');
      await k.tombol('Simpan sekolah').click();
      await expect(d.getByText('NPSN 8 digit angka.')).toBeVisible();
      await expect(k.isian('Sudin', d)).toHaveCount(0);
      await k.isian('Nama sekolah', d).fill(s.nama);
      await k.isian('NPSN', d).fill(s.npsn);
      await k.isian('Jenjang', d).selectOption('SLB');
      await k.tombol('Simpan sekolah').click();
      await expect(k.toast('Sekolah ditambahkan')).toContainText(s.npsn);

      await k.page.getByRole('textbox', { name: 'Cari sekolah' }).fill(s.npsn);
      await k.baris(s.nama).getByRole('button', { name: 'Kelola' }).click();
      await k.page.getByRole('menuitem', { name: 'Ubah sekolah' }).click();
      const u = k.dialog('Ubah sekolah');
      await expect(k.isian('NPSN', u)).toBeDisabled();
      await expect(k.isian('Jenjang', u)).toBeDisabled();
      await k.isian('Kepala sekolah', u).fill('Dra. Kepala Uji');
      await k.tombol('Simpan perubahan').click();
      await expect(k.baris(s.nama)).toContainText('Dra. Kepala Uji');

      await k.baris(s.nama).getByRole('button', { name: 'Kelola' }).click();
      await k.page.getByRole('menuitem', { name: 'Lihat detail' }).click();
      await expect(k.dialog(s.nama).getByText('Belum ada operator')).toBeVisible();
    }
  );

  test('SEKOLAH-POS-02 admin memilih Sudin', { tag: '@regression' }, async ({ api, masuk }) => {
    const s = isi();
    const k = new Halaman(await masuk('admin'));
    await k.buka('/dashboard/sekolah', 'Kelola sekolah');
    await k.tombol('Tambah sekolah').click();
    const d = k.dialog('Tambah sekolah');
    await k.isian('Sudin', d).selectOption({ label: 'Sudin Jakarta Selatan' });
    await k.isian('Nama sekolah', d).fill(s.nama);
    await k.isian('NPSN', d).fill(s.npsn);
    await k.isian('Jenjang', d).selectOption('PAUD');
    await k.tombol('Simpan sekolah').click();
    await expect(k.toast('Sekolah ditambahkan')).toBeVisible();
    const cari = { query: { search: s.npsn } };
    expect(await api.ok('stafJs', 'GET', '/api/sekolah', cari)).toHaveLength(1);
    expect(await api.ok('staf', 'GET', '/api/sekolah', cari)).toHaveLength(0);
  });

  test('SEKOLAH-NEG-01 batas wilayah dan NPSN', { tag: '@api' }, async ({ api }) => {
    const staf = await buatStaf(api, NPSN.smpn45);
    const js = await api.sekolahId(NPSN.smpn1Js);
    const [sudinJs] = await api.ok('stafJs', 'GET', '/api/sudin');
    // sudin_id kiriman staf diabaikan.
    const s = await api.ok(staf.sesi, 'POST', '/api/sekolah', {
      json: isi({ sudin_id: sudinJs.id })
    });
    expect(s.sudin_id).toBe(staf.akun.sudin_id);

    const path = `/api/sekolah/${s.id}`;
    const ganda = { json: isi({ npsn: s.npsn }) };
    expect(await api.gagal(staf.sesi, 409, 'POST', '/api/sekolah', ganda)).toContain('NPSN');
    await api.gagal('admin', 400, 'POST', '/api/sekolah', { json: isi() });
    await api.gagal('admin', 400, 'POST', '/api/sekolah', { json: isi({ sudin_id: js }) });
    for (const ubah of [{ npsn: '-1234567' }, { npsn: '123' }, { nama: '   ' }, { jenjang: 'TK' }])
      await api.gagal(staf.sesi, 400, 'POST', '/api/sekolah', { json: isi(ubah) });

    const { nama } = s;
    await api.gagal(staf.sesi, 403, 'PUT', path, { json: { nama, npsn: digitUnik(8) } });
    await api.gagal(staf.sesi, 403, 'PUT', path, { json: { nama, jenjang: 'SD' } });
    await api.gagal(staf.sesi, 404, 'PUT', `/api/sekolah/${js}`, { json: { nama } });
    await api.gagal('admin', 409, 'PUT', path, { json: { nama, npsn: NPSN.smpn45 } });
    const baru = digitUnik(8);
    expect((await api.ok('admin', 'PUT', path, { json: { nama, npsn: baru } })).npsn).toBe(baru);
  });

  test('SEKOLAH-NEG-02 operator tidak bisa membuka', { tag: '@regression' }, async ({ masuk }) => {
    const k = new Halaman(await masuk('operator'));
    await k.buka('/dashboard/sekolah');
    await expect(k.page.getByText('Halaman ini hanya untuk Sudin')).toBeVisible();
    await expect(k.tombol('Tambah sekolah')).toHaveCount(0);
  });
});
