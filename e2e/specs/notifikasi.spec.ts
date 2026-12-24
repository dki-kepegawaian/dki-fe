import { randomUUID } from 'node:crypto';
import { HalamanNotifikasi } from '../pages/notifikasi';
import { JS, buatOperator, buatStaf, buatTiket } from '../support/navigasi';
import { expect, test } from '../support/test';

test.describe('Notifikasi', () => {
  // Semua tes di sini membuat tiket di wilayah yang sama; paralel membuat hitungannya saling bertambah.
  test.describe.configure({ mode: 'default' });

  test(
    'NOTIF-POS-01 buka notifikasi menuju data terkait',
    { tag: '@sanity' },
    async ({ api, masuk }) => {
      const staf = await buatStaf(api, JS);
      const op = await buatOperator(api, JS);
      const tiket = await buatTiket(api, op.sesi);
      const n = new HalamanNotifikasi(await masuk(staf.sesi));
      await n.bukaNotifikasi();
      const belum = async () =>
        (await (await api.kirim(staf.sesi, 'GET', '/api/notifikasi')).json())
          .belum_dibaca as number;
      const sebelum = await belum();
      expect(sebelum).toBeGreaterThan(0);
      await n.butir(tiket.nomor).getByRole('button', { name: 'Buka' }).click();
      await expect(n.page).toHaveURL(new RegExp(`/dashboard/dapodik/${tiket.id}$`));
      await expect(n.judul(`Tinjau tiket ${tiket.nomor}`)).toBeVisible();
      await expect.poll(belum).toBe(sebelum - 1);
      await expect(n.tombolAtas).toHaveAccessibleName(`Notifikasi ${sebelum - 1}`);
    }
  );

  test(
    'NAV-POS-20 klik badge baris membuka detail, breadcrumb kembali ke daftar',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const op = await buatOperator(api, JS);
      const tiket = await buatTiket(api, op.sesi);
      const n = new HalamanNotifikasi(await masuk(op.sesi));
      await n.buka('/dashboard/dapodik');
      await n.baris(tiket.nomor).getByText('Baru', { exact: true }).click();
      await expect(n.page).toHaveURL(new RegExp(`/dashboard/dapodik/${tiket.id}$`));
      const jejak = n.page.getByRole('navigation', { name: 'Breadcrumb' });
      await jejak.getByRole('link', { name: 'Layanan Dapodik' }).click();
      await expect(n.page).toHaveURL(/\/dashboard\/dapodik$/);
      await jejak.getByRole('link', { name: 'Teralur' }).click();
      await expect(n.page).toHaveURL(/\/dashboard$/);
    }
  );

  test(
    'NOTIF-POS-03 notifikasi baru muncul tanpa memuat ulang dan bisa dibuka',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const staf = await buatStaf(api, JS);
      const op = await buatOperator(api, JS);
      const n = new HalamanNotifikasi(await masuk(staf.sesi));
      const muat = n.page.waitForResponse(/\/api\/notifikasi\?/);
      await n.buka('/dashboard/dapodik');
      await muat;
      const dua = [await buatTiket(api, op.sesi), await buatTiket(api, op.sesi)];
      for (const t of dua) await expect(n.toast(t.nomor)).toBeVisible({ timeout: 12_000 });
      await n.toast(dua[1].nomor).getByRole('button', { name: 'Buka' }).click();
      await expect(n.judul(`Tinjau tiket ${dua[1].nomor}`)).toBeVisible();
    }
  );

  test('NOTIF-POS-02 tandai semua dibaca', { tag: '@regression' }, async ({ api, masuk }) => {
    const staf = await buatStaf(api, JS);
    const op = await buatOperator(api, JS);
    await buatTiket(api, op.sesi);
    const n = new HalamanNotifikasi(await masuk(staf.sesi));
    await n.bukaNotifikasi();
    await expect(n.tandaiSemua).toBeEnabled();
    await n.tandaiSemua.click();
    await expect(n.toast('Semua notifikasi ditandai dibaca')).toBeVisible();
    await expect(n.tombolAtas).toHaveAccessibleName('Notifikasi 0');
    await expect(n.tandaiSemua).toBeDisabled();
  });

  test('NOTIF-NEG-01 notifikasi milik orang lain', { tag: '@api' }, async ({ api }) => {
    const staf = await buatStaf(api, JS);
    const op = await buatOperator(api, JS);
    await buatTiket(api, op.sesi);
    const [punya] = await api.ok(staf.sesi, 'GET', '/api/notifikasi');
    // Rute sebenarnya POST (matriks menulis PUT).
    expect(await api.gagal(op.sesi, 404, 'POST', `/api/notifikasi/${punya.id}/baca`)).toBe(
      'notifikasi tidak ditemukan'
    );
    const [kini] = await api.ok(staf.sesi, 'GET', '/api/notifikasi');
    expect(kini.dibaca_at ?? null).toBeNull();
  });

  test(
    'NOTIF-NEG-02 pengingat tenggat Anjab bisa dibuka',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      // Pengingat Anjab yang lewat tenggat butuh jam server, jadi responsnya dipalsukan dengan
      // bentuk tautan yang sama seperti dasbor_service.go: "/anjab/{id}".
      const staf = await buatStaf(api, JS);
      const id = randomUUID();
      const page = await masuk(staf.sesi);
      await page.route(/\/api\/notifikasi\?/, (r) =>
        r.fulfill({
          headers: { 'Access-Control-Allow-Origin': '*' },
          json: {
            data: [
              {
                id: randomUUID(),
                judul: 'Tenggat terlewat',
                pesan: 'Tenggat Analisis Jabatan terlewat 1 hari.',
                tautan: `/anjab/${id}`,
                dibaca_at: new Date().toISOString(),
                created_at: new Date().toISOString()
              }
            ],
            belum_dibaca: 0,
            pagination: { page: 1, per_page: 20, max_page: 1, total: 1 }
          }
        })
      );
      const n = new HalamanNotifikasi(page);
      await n.bukaNotifikasi();
      await n.butir('terlewat').getByRole('button', { name: 'Buka' }).click();
      await expect(page).toHaveURL(new RegExp(`/dashboard/anjab/sekolah/${id}$`), {
        timeout: 5000
      });
    }
  );

  test('NOTIF-NEG-03 pengingat tidak ganda', { tag: '@api' }, async ({ api }) => {
    const tugas: { sisa_hari: number; tautan: string }[] = await api.ok(
      'staf',
      'GET',
      '/api/dasbor/tugas',
      { query: { per_page: 100 } }
    );
    const lewat = tugas.find((t) => t.sisa_hari < 0);
    // Tenggat dihitung dari jam server, jadi tugas lewat tenggat tidak bisa dibuat dari sini.
    test.skip(!lewat, 'butuh jam server: belum ada tugas staf yang lewat tenggat');
    await api.ok('admin', 'POST', '/api/dasbor/pengingat-tenggat');
    await api.ok('admin', 'POST', '/api/dasbor/pengingat-tenggat');
    const semua: { judul: string; tautan: string }[] = await api.ok(
      'staf',
      'GET',
      '/api/notifikasi',
      { query: { per_page: 100 } }
    );
    expect(
      semua.filter((n) => n.judul === 'Tenggat terlewat' && n.tautan === lewat!.tautan)
    ).toHaveLength(1);
  });

  test(
    'NOTIF-A11Y-01 angka notifikasi terbaca pembaca layar',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const staf = await buatStaf(api, JS);
      const op = await buatOperator(api, JS);
      await buatTiket(api, op.sesi);
      const n = new HalamanNotifikasi(await masuk(staf.sesi));
      await n.buka('/dashboard');
      const { belum_dibaca } = await (await api.kirim(staf.sesi, 'GET', '/api/notifikasi')).json();
      expect(belum_dibaca).toBeGreaterThan(0);
      await expect(n.tombolAtas).toHaveAccessibleName(`Notifikasi ${belum_dibaca}`);
    }
  );
});
