import { randomUUID } from 'node:crypto';
import type { Locator } from '@playwright/test';
import { HalamanKerangka } from '../pages/navigasi';
import type { Api, Peran } from '../support/api';
import { MB, NPSN, hariKerja, pdf, tanggal, unik } from '../support/data';
import {
  JS,
  buatArsip,
  buatCuti,
  buatDisiplin,
  buatKinerja,
  buatKp,
  buatOperator,
  buatPensiun,
  buatStaf,
  buatTiket,
  guruCuti,
  guruPw
} from '../support/navigasi';
import { expect, pelanggaranAxe, test } from '../support/test';

const MENU_STAF = [
  'Beranda',
  'Tugas Saya',
  'Daftar Pengajuan',
  'Cuti',
  'Pensiun',
  'Kenaikan Pangkat',
  'Sikap Disiplin',
  'Analisis Jabatan',
  'Surat & Arsip',
  'Layanan Dapodik',
  'Kinerja P3K PW',
  'Data sekolah & guru',
  'Kelola sekolah',
  'Kelola akun'
];
const MENU: Record<'staf' | 'admin' | 'operator' | 'pimpinan', string[]> = {
  staf: MENU_STAF,
  admin: MENU_STAF,
  operator: [
    'Beranda',
    'Notifikasi',
    'Cuti',
    'Pensiun',
    'Kenaikan Pangkat',
    'Analisis Jabatan',
    'Layanan Dapodik',
    'Kinerja P3K PW',
    'Data guru sekolah',
    'Arsip dokumen'
  ],
  pimpinan: ['Beranda', 'Keputusan', 'Sikap Disiplin', 'Rekap kepegawaian']
};

/** Satu data per modul milik SMP Negeri 45 untuk uji akses. */
async function dataSekolah(api: Api) {
  const guru = await api.guru(NPSN.smpn45, { tmt_golongan: '2018-04-01' });
  const pw = await guruPw(api, NPSN.smpn45);
  const arsip = await buatArsip(api, 'operator', guru.id);
  return {
    guru,
    cuti: await buatCuti(api, 'operator', pw.id),
    pensiun: await buatPensiun(api, 'operator', guru.id),
    kp: await buatKp(api, 'operator', guru.id),
    disiplin: await buatDisiplin(api, (await api.guru(NPSN.smpn45)).id),
    dapodik: await buatTiket(api, 'operator', 'revisi_akun_operator'),
    kinerja: await buatKinerja(api, 'operator', pw.id),
    arsip
  };
}

/** Rute API dan layar untuk satu paket data. */
const rinci = (d: Awaited<ReturnType<typeof dataSekolah>>) => [
  { modul: 'cuti', api: `/api/cuti/${d.cuti.id}`, layar: `/dashboard/cuti/${d.cuti.id}` },
  {
    modul: 'pensiun',
    api: `/api/pensiun/${d.pensiun.id}`,
    layar: `/dashboard/pensiun/${d.pensiun.id}`
  },
  {
    modul: 'kenaikan pangkat',
    api: `/api/kenaikan-pangkat/${d.kp.id}`,
    layar: `/dashboard/kenaikan-pangkat/${d.kp.id}`
  },
  {
    modul: 'disiplin',
    api: `/api/disiplin/${d.disiplin.id}`,
    layar: `/dashboard/disiplin/${d.disiplin.id}`
  },
  {
    modul: 'dapodik',
    api: `/api/dapodik/${d.dapodik.id}`,
    layar: `/dashboard/dapodik/${d.dapodik.id}`
  },
  {
    modul: 'kinerja',
    api: `/api/kinerja-p3k/${d.kinerja.id}`,
    layar: `/dashboard/kinerja-p3k/${d.kinerja.id}`
  },
  { modul: 'arsip', api: `/api/arsip/${d.arsip.id}`, layar: `/dashboard/arsip/${d.arsip.id}` }
];

/** Tiap label harus terhubung ke isiannya. */
async function cekLabel(dalam: Locator, label: string[]) {
  for (const l of label)
    await expect.soft(dalam.getByLabel(l).first(), l).toBeVisible({ timeout: 2000 });
}

test.describe('Kerangka & Hak Akses', () => {
  test('NAV-POS-01 menu samping sesuai peran', { tag: '@sanity' }, async ({ masuk }) => {
    for (const peran of Object.keys(MENU) as (keyof typeof MENU)[]) {
      const k = new HalamanKerangka(await masuk(peran));
      await k.buka('/dashboard');
      // Nama tautan boleh diikuti angka penghitung.
      await expect(k.menu.getByRole('link')).toHaveText(
        MENU[peran].map((m) => new RegExp(`^${m}\\d*$`))
      );
    }
  });

  test('NAV-POS-02 cari cepat dari bilah atas', { tag: '@regression' }, async ({ api, masuk }) => {
    const nama = unik('Carisaya');
    const guru = await guruCuti(api, NPSN.smpn45, { nama });
    const cuti = await buatCuti(api, 'operator', guru.id);

    const op = new HalamanKerangka(await masuk('operator'));
    await op.buka('/dashboard');
    await op.cari.fill(nama);
    await op.cari.press('Enter');
    await expect(op.page).toHaveURL(/\/dashboard\/pendidik\?search=/);
    await expect(op.baris(nama)).toBeVisible();

    const staf = new HalamanKerangka(await masuk('staf'));
    await staf.buka('/dashboard');
    await staf.cari.fill(nama);
    await staf.cari.press('Enter');
    await expect(staf.page).toHaveURL(/\/dashboard\/pengajuan\?search=/);
    await expect(staf.baris(cuti.nomor)).toBeVisible();
  });

  test('NAV-NEG-01 peran salah ditolak API', { tag: '@api' }, async ({ api }) => {
    const guru = await api.guru(NPSN.smpn45);
    const x = randomUUID();
    // Kelompok peran dari tabel rute backend (modules/*/routes.go).
    const O: Peran[] = ['operator'];
    const S: Peran[] = ['staf'];
    const SA: Peran[] = ['staf', 'admin'];
    const tulis: [string, string, Peran[]][] = [
      ['POST', '/api/cuti', O],
      ['POST', `/api/cuti/${x}/perbaikan`, O],
      ['POST', `/api/cuti/${x}/periksa`, S],
      ['POST', '/api/cuti/terima-surat-fisik', S],
      ['POST', `/api/cuti/${x}/batalkan`, O],
      ['POST', `/api/cuti/${x}/kembalikan`, S],
      ['POST', `/api/cuti/${x}/keputusan`, S],
      ['POST', '/api/pensiun', O],
      ['POST', '/api/pensiun/berkas', O],
      ['POST', `/api/pensiun/${x}/perbaikan`, O],
      ['POST', `/api/pensiun/${x}/batalkan`, O],
      ['POST', `/api/pensiun/${x}/verifikasi`, S],
      ['POST', `/api/pensiun/${x}/kirim-bkd`, S],
      ['POST', `/api/pensiun/${x}/sk`, S],
      ['POST', '/api/kenaikan-pangkat', O],
      ['POST', '/api/kenaikan-pangkat/berkas', O],
      ['POST', `/api/kenaikan-pangkat/${x}/perbaikan`, O],
      ['POST', `/api/kenaikan-pangkat/${x}/batalkan`, O],
      ['POST', `/api/kenaikan-pangkat/${x}/tolak-bkd`, S],
      ['POST', `/api/kenaikan-pangkat/${x}/verifikasi`, S],
      ['POST', '/api/kenaikan-pangkat/kirim-bkd', S],
      ['POST', `/api/kenaikan-pangkat/${x}/sk`, S],
      ['PUT', '/api/kenaikan-pangkat/pengaturan', S],
      ['POST', '/api/disiplin', S],
      ['POST', `/api/disiplin/${x}/kelengkapan`, S],
      ['POST', `/api/disiplin/${x}/laporan-pelaksanaan`, S],
      ['POST', `/api/disiplin/${x}/verifikasi`, S],
      ['POST', `/api/disiplin/${x}/pemeriksaan`, S],
      ['POST', `/api/disiplin/${x}/rekomendasi`, S],
      ['POST', `/api/disiplin/${x}/catat-keputusan`, S],
      ['POST', `/api/disiplin/${x}/tindak-lanjut`, S],
      ['POST', `/api/disiplin/${x}/tutup`, S],
      ['POST', `/api/disiplin/${x}/keputusan`, ['pimpinan']],
      ['POST', '/api/dapodik', O],
      ['POST', `/api/dapodik/${x}/lengkapi`, O],
      ['POST', `/api/dapodik/${x}/batalkan`, O],
      ['POST', `/api/dapodik/${x}/tinjau`, S],
      ['POST', '/api/dapodik/layanan', S],
      ['PUT', '/api/dapodik/layanan/lainnya', S],
      ['POST', '/api/kinerja-p3k', O],
      ['PUT', `/api/kinerja-p3k/${x}`, O],
      ['POST', `/api/kinerja-p3k/${x}/dokumen`, O],
      ['POST', `/api/kinerja-p3k/${x}/buka-kembali`, S],
      ['POST', `/api/kinerja-p3k/${x}/final`, S],
      ['POST', '/api/surat', SA],
      ['PUT', `/api/surat/${x}`, SA],
      ['POST', '/api/surat/jenis', SA],
      ['PUT', '/api/surat/jenis/surat_tugas', SA],
      ['POST', `/api/surat/${x}/buat-dokumen`, SA],
      ['POST', `/api/surat/${x}/final`, SA],
      ['POST', `/api/surat/${x}/batal`, SA],
      ['POST', `/api/surat/${x}/serahkan`, SA],
      ['POST', '/api/arsip', ['staf', 'admin', 'operator']],
      ['POST', `/api/arsip/${x}/versi`, ['staf', 'admin', 'operator']],
      ['POST', '/api/anjab/periode', S],
      ['PUT', `/api/anjab/periode/${x}`, S],
      ['POST', `/api/anjab/periode/${x}/impor`, S],
      ['POST', `/api/anjab/periode/${x}/buka`, S],
      ['PUT', `/api/anjab/periode/${x}/tenggat`, S],
      ['POST', `/api/anjab/periode/${x}/pengingat`, S],
      ['PUT', `/api/anjab/sekolah/${x}/rombel`, O],
      ['POST', `/api/anjab/sekolah/${x}/guru`, O],
      ['PUT', `/api/anjab/sekolah/${x}/guru/${x}`, O],
      ['DELETE', `/api/anjab/sekolah/${x}/guru/${x}`, O],
      ['POST', `/api/anjab/sekolah/${x}/kirim`, O],
      ['POST', `/api/anjab/sekolah/${x}/tinjau`, S],
      ['POST', '/api/pendidik', SA],
      ['PUT', `/api/pendidik/${guru.id}`, SA],
      ['POST', '/api/akun', SA],
      ['POST', '/api/akun/operator-massal', SA],
      ['PUT', `/api/akun/${x}`, SA],
      ['PUT', `/api/akun/${x}/password`, SA],
      ['DELETE', `/api/akun/${x}`, SA],
      ['POST', '/api/sekolah', SA],
      ['PUT', `/api/sekolah/${x}`, SA],
      ['PUT', `/api/sudin/${x}/kontak`, SA],
      ['POST', '/api/dasbor/pengingat-tenggat', ['admin']]
    ];
    const semua: Peran[] = ['staf', 'operator', 'pimpinan', 'admin'];
    for (const [method, path, boleh] of tulis)
      for (const peran of semua.filter((p) => !boleh.includes(p))) {
        const res = await api.kirim(peran, method, path, { json: { nama: 'Diubah' } });
        expect
          .soft(`${res.status()} ${(await res.json()).error}`, `${peran} ${method} ${path}`)
          .toBe('403 peran Anda tidak diizinkan untuk aksi ini');
      }
    expect((await api.ok('admin', 'GET', `/api/pendidik/${guru.id}`)).nama).toBe(guru.nama);
  });

  test('NAV-NEG-02 data sekolah lain tidak terbaca', { tag: '@api' }, async ({ api, masuk }) => {
    test.slow();
    const d = await dataSekolah(api);
    const dokumen: string = d.dapodik.lampiran[0].dokumen.id;
    for (const r of rinci(d)) {
      // Sikap Disiplin tertutup untuk semua sekolah.
      if (r.modul === 'disiplin') {
        await api.gagal('operator', 403, 'GET', r.api);
        await api.gagal('operatorSd', 403, 'GET', r.api);
        continue;
      }
      // Pemilik bisa membaca, sekolah lain tidak.
      await api.ok('operator', 'GET', r.api);
      expect(await api.gagal('operatorSd', 404, 'GET', r.api), r.modul).toMatch(
        /(data|dokumen) tidak ditemukan/
      );
    }
    expect(await api.gagal('operatorSd', 404, 'GET', `/api/dokumen/${dokumen}`)).toBe(
      'dokumen tidak ditemukan'
    );
    await api.gagal('operatorSd', 404, 'GET', `/api/arsip/${d.arsip.id}/unduh`);

    const page = await masuk('operatorSd');
    for (const r of rinci(d)) {
      await page.goto(r.layar);
      await expect
        .soft(
          page
            .getByRole('main')
            .getByText(/tidak ditemukan|tidak punya akses/i)
            .first(),
          r.modul
        )
        .toBeVisible();
      await expect.soft(page.getByText(d.guru.nama), r.modul).toHaveCount(0);
    }
  });

  test(
    'NAV-NEG-03 staf Sudin lain tidak bisa membaca atau mengubah',
    { tag: '@api' },
    async ({ api }) => {
      test.slow();
      const d = await dataSekolah(api);
      for (const r of rinci(d)) await api.gagal('stafJs', 404, 'GET', r.api);

      const awal: unknown[] = [];
      for (const r of rinci(d)) awal.push((await api.ok('staf', 'GET', r.api)).status);

      const ya = { berkas_lengkap: true, berkas_terbaca: true };
      const penilaian = [{ jenis: 'sk_cpns', valid: true }];
      const aksi: [string, string, Parameters<Api['gagal']>[4]][] = [
        ['POST', `/api/cuti/${d.cuti.id}/periksa`, { json: ya }],
        ['POST', `/api/pensiun/${d.pensiun.id}/verifikasi`, { json: { penilaian } }],
        ['POST', `/api/kenaikan-pangkat/${d.kp.id}/verifikasi`, { json: { penilaian } }],
        [
          'POST',
          `/api/disiplin/${d.disiplin.id}/verifikasi`,
          {
            json: {
              keputusan: 'layak',
              identitas_sesuai: true,
              kronologi_jelas: true,
              bukti_memadai: true,
              dalam_kewenangan: true
            }
          }
        ],
        [
          'POST',
          `/api/dapodik/${d.dapodik.id}/tinjau`,
          { json: { keputusan: 'selesai', catatan: 'x' } }
        ],
        [
          'POST',
          `/api/kinerja-p3k/${d.kinerja.id}/final`,
          { form: { berkas: pdf(), ttd_jelas: true, data_sesuai: true } }
        ],
        ['POST', `/api/arsip/${d.arsip.id}/versi`, { form: { berkas: pdf() } }],
        [
          'PUT',
          `/api/pendidik/${d.guru.id}`,
          {
            json: {
              sekolah_id: await api.sekolahId(JS),
              nama: 'Diubah',
              status_kepegawaian: 'PNS'
            }
          }
        ]
      ];
      for (const [method, path, opsi] of aksi) await api.gagal('stafJs', 404, method, path, opsi);

      for (const [i, r] of rinci(d).entries())
        expect((await api.ok('staf', 'GET', r.api)).status, r.modul).toBe(awal[i]);
      expect((await api.ok('staf', 'GET', `/api/arsip/${d.arsip.id}`)).versi_terkini).toBe(1);
      expect((await api.ok('staf', 'GET', `/api/pendidik/${d.guru.id}`)).nama).toBe(d.guru.nama);
    }
  );

  // C-15: admin hanya memantau; tombol aksi staf tidak ditampilkan.
  test(
    'NAV-NEG-04 admin tidak ditawari tombol aksi staf',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const d = await dataSekolah(api);
      const layar = [
        [`/dashboard/cuti/${d.cuti.id}`, /^(Berkas lengkap|Kirim)/],
        [`/dashboard/pensiun/${d.pensiun.id}`, /^(Simpan|Teruskan|Kembalikan|Verifikasi)/],
        [`/dashboard/kenaikan-pangkat/${d.kp.id}`, /^(Tandai terverifikasi|Kirim catatan)/],
        [`/dashboard/disiplin/${d.disiplin.id}`, /^(Teruskan|Kembalikan)/],
        [`/dashboard/dapodik/${d.dapodik.id}`, /^(Selesaikan|Tandai|Minta|Kirim)/]
      ] as const;
      const staf = await masuk('staf');
      const admin = await masuk('admin');
      for (const [path, aksi] of layar) {
        // Pembanding: polanya memang mengenali tombol staf di layar yang sama.
        await staf.goto(path);
        await expect
          .soft(staf.getByRole('main').getByRole('button', { name: aksi }).first(), path)
          .toBeVisible();
        await admin.goto(path);
        await expect(admin.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
        await expect
          .soft(admin.getByRole('main').getByRole('button', { name: aksi }), path)
          .toHaveCount(0);
      }
    }
  );

  test(
    'NAV-NEG-05 halaman khusus operator dibuka peran lain',
    { tag: '@regression' },
    async ({ masuk }) => {
      const page = await masuk('staf');
      // Pembanding: Cuti sudah benar.
      await page.goto('/dashboard/cuti/ajukan');
      await expect(page.getByText('Tidak punya akses')).toBeVisible();
      for (const path of ['/dashboard/pensiun/ajukan', '/dashboard/kenaikan-pangkat/ajukan']) {
        await page.goto(path);
        await expect.soft(page.getByText('Tidak punya akses'), path).toBeVisible({
          timeout: 5000
        });
      }
    }
  );

  test('NAV-NEG-06 halaman sudin dibuka operator', { tag: '@regression' }, async ({ masuk }) => {
    const page = await masuk('operator');
    for (const path of ['/dashboard/surat', '/dashboard/arsip/log', '/dashboard/disiplin']) {
      await page.goto(path);
      const main = page.getByRole('main');
      await expect
        .soft(main.getByText(/akses|hanya untuk|tidak diizinkan/i).first(), path)
        .toBeVisible({ timeout: 8000 });
      await expect.soft(main.getByText('Koneksi ke server terputus'), path).toHaveCount(0);
    }
  });

  test('NAV-NEG-07 halaman tidak ada', { tag: '@regression' }, async ({ masuk }) => {
    const page = await masuk('staf');
    const res = await page.goto('/dashboard/tidak-ada');
    expect(res?.status()).toBe(404);
    await expect(page.getByText(/tidak ditemukan/i)).toBeVisible();
    await expect(
      page
        .getByRole('link', { name: /beranda/i })
        .or(page.getByRole('button', { name: /beranda/i }))
    ).toBeVisible();
  });

  test('NAV-NEG-08 galat 500 pada daftar', { tag: '@regression' }, async ({ masuk }) => {
    const page = await masuk('staf');
    const k = new HalamanKerangka(page);
    for (const [path, api] of [
      ['/dashboard/pendidik', '**/api/pendidik?*'],
      ['/dashboard/pengajuan', '**/api/dasbor/pengajuan?*'],
      ['/dashboard/cuti', '**/api/cuti?*']
    ]) {
      await page.route(api, (r) =>
        r.fulfill({
          status: 500,
          json: { error: 'galat uji' },
          headers: { 'Access-Control-Allow-Origin': '*' }
        })
      );
      await page.goto(path);
      await expect(k.galatMuat.first(), path).toBeVisible({ timeout: 30_000 });
      await page.unroute(api);
      await k.tombol('Coba lagi').first().click();
      await expect(k.galatMuat, path).toHaveCount(0);
      await expect(page.getByRole('table').first(), path).toBeVisible();
    }
  });

  test('NAV-BND-01 daftar lebih dari 100 baris', { tag: '@regression' }, async ({ api, masuk }) => {
    test.setTimeout(240_000);
    const op = await buatOperator(api, JS);
    const butuh = 105;
    // Data JS disimpan antar-run; hanya kekurangannya yang dibuat.
    const jumlah = async (path: string) =>
      (await (await api.kirim(op.sesi, 'GET', path, { query: { per_page: 1 } })).json()).pagination
        .total as number;
    const kurangCuti = butuh - (await jumlah('/api/cuti'));
    const kurangArsip = butuh - (await jumlah('/api/arsip'));
    if (kurangCuti > 0 || kurangArsip > 0) {
      const guru = await guruCuti(api, JS);
      for (let i = 0; i < kurangCuti; i++)
        await buatCuti(api, op.sesi, guru.id, hariKerja(i + 1, tanggal(30)));
      for (let i = 0; i < kurangArsip; i++) await buatArsip(api, op.sesi, guru.id);
    }
    // Paginasi server diperiksa dengan panggilan sungguhan.
    const res = await api.kirim(op.sesi, 'GET', '/api/cuti', { query: { per_page: 110 } });
    expect.soft((await res.json()).data.length).toBeGreaterThanOrEqual(100);

    const page = await masuk(op.sesi);
    const k = new HalamanKerangka(page);
    // [layar, endpoint, tombol, awal, langkah]
    for (const [path, endpoint, tombol, langkah] of [
      ['/dashboard/cuti', '/api/cuti', 'Muat lebih banyak', 10],
      ['/dashboard/arsip', '/api/arsip', 'Muat lebih banyak', 8]
    ] as const) {
      await page.goto(path);
      let minta = langkah;
      while (minta <= 100) {
        const berikut = minta + langkah;
        const jawab = page.waitForResponse(
          (r) => r.url().includes(endpoint) && r.url().includes(`per_page=${berikut}`)
        );
        await k.tombol(tombol).click();
        const isi = await (await jawab).json();
        expect(isi.data.length, `${path} per_page=${berikut}`).toBe(
          Math.min(berikut, isi.pagination.total)
        );
        minta = berikut as typeof langkah;
      }
    }
  });

  test('NAV-BND-01 notifikasi lebih dari 100', { tag: '@regression' }, async ({ api, masuk }) => {
    test.setTimeout(240_000);
    const op = await buatOperator(api, JS);
    const hitung = async () =>
      (
        await (
          await api.kirim('stafJs', 'GET', '/api/notifikasi', { query: { per_page: 1 } })
        ).json()
      ).pagination.total as number;
    const kurang = 105 - (await hitung());
    for (let i = 0; i < kurang; i++) await buatTiket(api, op.sesi);
    const res = await api.kirim('stafJs', 'GET', '/api/notifikasi', { query: { per_page: 120 } });
    expect.soft((await res.json()).data.length).toBeGreaterThanOrEqual(100);
    const k = new HalamanKerangka(await masuk('stafJs'));
    await k.buka('/dashboard/notifikasi', 'Notifikasi');
    const total = await hitung();
    for (let n = 40; n <= 120; n += 20) {
      await k.tombol('Muat lebih lama').click();
      const tampil = Math.min(n, total);
      if (tampil === total) {
        // Semua sudah tampil: penghitung dan tombolnya hilang.
        await expect(k.tombol('Muat lebih lama')).toBeHidden();
        break;
      }
      await expect(k.page.getByText(`Menampilkan ${tampil} dari`)).toBeVisible();
    }
  });

  test(
    'NAV-BND-02 unggahan total di atas 11 MB',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const page = await masuk('staf');
      let kirim = 0;
      await page.route('**/api/disiplin', async (r) => {
        if (r.request().method() === 'POST') {
          kirim++;
          await r.abort();
        } else await r.continue();
      });
      const k = new HalamanKerangka(page);
      await k.buka('/dashboard/disiplin/laporkan');
      await k.isian('NIP pegawai').fill(guru.nip);
      await k.pilih(k.isian('Jenis dugaan pelanggaran'), 'Ketidakhadiran tanpa keterangan');
      await page.locator('textarea').first().fill('Uji batas unggahan.');
      await k.isiTanggal(page.getByLabel('Tanggal kejadian 1'), tanggal(-3));
      await page.getByPlaceholder('Kejadian').fill('Tidak hadir');
      const berkas = page.locator('input[type=file]');
      await berkas.nth(0).setInputFiles(pdf('bukti-awal.pdf', 6 * MB));
      await berkas.nth(1).setInputFiles(pdf('pendukung.pdf', 6 * MB));
      await expect(page.getByText('pendukung.pdf')).toBeVisible();
      await k.centang(/Saya menyatakan/).click();
      await k.tombol('Kirim laporan').click();
      await expect(page.getByText(/11 ?MB|total/i).first()).toBeVisible({ timeout: 5000 });
      expect(kirim).toBe(0);
    }
  );

  test('NAV-A11Y-01 navigasi di layar 375 px', { tag: '@regression' }, async ({ masuk }) => {
    const page = await masuk('operator');
    await page.setViewportSize({ width: 375, height: 812 });
    const k = new HalamanKerangka(page);
    await k.buka('/dashboard');
    const geser = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    for (const [menu, url] of [
      ['Cuti', /\/dashboard\/cuti$/],
      ['Data guru sekolah', /\/dashboard\/pendidik$/]
    ] as const) {
      await k.bukaMenu.click();
      const laci = k.dialog('Menu');
      await expect(laci).toBeVisible();
      await laci.getByRole('link', { name: menu }).click();
      await expect(page).toHaveURL(url);
      await expect(laci).toBeHidden();
      await expect(page.getByRole('table').first()).toBeVisible();
      expect(await geser(), menu).toBeLessThanOrEqual(0);
    }
    await page.goto('/dashboard/cuti/ajukan');
    await expect(page.locator('input[type=file]').first()).toBeAttached();
    expect(await geser(), 'formulir cuti').toBeLessThanOrEqual(0);
  });

  test(
    'NAV-A11Y-02 isian formulir punya label terprogram',
    { tag: '@regression' },
    async ({ masuk }) => {
      test.slow();
      // Diperiksa pada formulir akun, pendidik, kata sandi, dan Dapodik.
      const page = await masuk('admin');
      const k = new HalamanKerangka(page);
      await k.buka('/dashboard/akun', 'Kelola akun');
      await k.tombol('Tambah akun').click();
      await cekLabel(k.dialog('Tambah akun'), ['Nama lengkap', 'Nama pengguna', 'NIP', 'Peran']);
      await k.buka('/dashboard/pendidik', 'Data Pendidik dan Tendik');
      await k.tombol('Tambah pendidik').click();
      await cekLabel(k.dialog('Tambah pendidik'), ['Nama lengkap', 'NIK', 'NUPTK', 'Sekolah']);
      await k.buka('/dashboard/profil', 'Kelola Profil Akun');
      await cekLabel(page.getByRole('main'), ['Kata sandi saat ini', 'Ulangi kata sandi baru']);
      const op = await masuk('operator');
      await op.goto('/dashboard/dapodik/ajukan?layanan=revisi_akun_operator');
      await cekLabel(op.getByRole('main'), ['Nama operator lama', 'NIK operator baru']);
    }
  );

  test(
    'NAV-A11Y-03 dialog konfirmasi ramah keyboard',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const staf = await buatStaf(api, NPSN.smpn45);
      const k = new HalamanKerangka(await masuk(staf.sesi));
      await k.buka('/dashboard/profil', 'Kelola Profil Akun');
      const pemicu = k.tombol(/Keluarkan semua sesi lain/);
      await pemicu.focus();
      await k.page.keyboard.press('Enter');
      const dialog = k.dialog('Keluarkan semua sesi lain?');
      await expect(dialog).toBeVisible();
      for (let i = 0; i < 6; i++) {
        await k.page.keyboard.press('Tab');
        await expect(dialog.locator(':focus')).toHaveCount(1);
      }
      await k.page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(pemicu).toBeFocused();
    }
  );

  // Dipisah dua supaya pelanggaran baru tidak tersembunyi di balik celah label yang sudah diketahui.
  const TANPA_LABEL = /: (label|select-name) \(/;
  for (const [judul, celahLabel] of [
    ['selain label isian', false],
    ['label isian', true]
  ] as const)
    test(
      `NAV-A11Y-04 axe di setiap halaman utama: ${judul}`,
      { tag: '@regression' },
      async ({ api, masuk }) => {
        test.setTimeout(240_000);
        const d = await dataSekolah(api);
        const operator = [
          '/dashboard',
          '/dashboard/notifikasi',
          '/dashboard/cuti',
          '/dashboard/cuti/ajukan',
          `/dashboard/cuti/${d.cuti.id}`,
          '/dashboard/pensiun',
          '/dashboard/pensiun/ajukan',
          `/dashboard/pensiun/${d.pensiun.id}`,
          '/dashboard/kenaikan-pangkat',
          '/dashboard/kenaikan-pangkat/ajukan',
          `/dashboard/kenaikan-pangkat/${d.kp.id}`,
          '/dashboard/dapodik',
          '/dashboard/dapodik/ajukan?layanan=revisi_akun_operator',
          `/dashboard/dapodik/${d.dapodik.id}`,
          '/dashboard/anjab',
          '/dashboard/kinerja-p3k',
          `/dashboard/kinerja-p3k/${d.kinerja.id}`,
          '/dashboard/pendidik',
          `/dashboard/pendidik/${d.guru.id}`,
          '/dashboard/arsip',
          `/dashboard/arsip/${d.arsip.id}`,
          '/dashboard/profil'
        ];
        const staf = [
          '/dashboard',
          '/dashboard/tugas',
          '/dashboard/pengajuan',
          `/dashboard/cuti/${d.cuti.id}`,
          '/dashboard/disiplin',
          '/dashboard/disiplin/laporkan',
          `/dashboard/disiplin/${d.disiplin.id}`,
          '/dashboard/surat',
          '/dashboard/surat/baru',
          '/dashboard/anjab',
          '/dashboard/dapodik',
          `/dashboard/dapodik/${d.dapodik.id}`,
          '/dashboard/pendidik',
          '/dashboard/bantuan'
        ];
        const temuan: string[] = [];
        for (const [peran, daftar] of [
          ['operator', operator],
          ['staf', staf]
        ] as const) {
          const page = await masuk(peran);
          for (const path of daftar) {
            await page.goto(path);
            await expect(page.getByRole('heading').first()).toBeVisible();
            await expect(page.getByRole('status', { name: 'Memuat' })).toHaveCount(0);
            for (const v of await pelanggaranAxe(page)) temuan.push(`${peran} ${path}: ${v}`);
          }
        }
        expect(temuan.filter((t) => TANPA_LABEL.test(t) === celahLabel)).toEqual([]);
      }
    );
});
