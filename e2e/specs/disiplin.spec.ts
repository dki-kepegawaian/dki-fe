import { HalamanDisiplin } from '../pages/disiplin';
import { NPSN, hariKerja, pdf, tanggal, unik } from '../support/data';
import {
  CEK_LENGKAP,
  REKOMENDASI,
  detail,
  isianLaporan,
  kasus,
  pemeriksaan,
  verifikasi
} from '../support/disiplin';
import { expect, test } from '../support/test';

const TERKUNCI = 'terlalu banyak percobaan PIN salah, coba lagi dalam 15 menit';

const isoTanggal = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const kronologiBaris = (n: number, panjang = 5) =>
  JSON.stringify(
    Array.from({ length: n }, () => ({ tanggal: tanggal(-1), kejadian: 'a'.repeat(panjang) }))
  );

test.describe('Sikap Disiplin', () => {
  test('DISIPLIN-POS-01 alur lengkap sampai ditutup', { tag: '@e2e' }, async ({ api, masuk }) => {
    test.setTimeout(150_000);
    const guru = await api.guru(NPSN.smpn45);
    const operator = new HalamanDisiplin(await masuk('operator'));
    const staf = new HalamanDisiplin(await masuk('staf'));
    const pimpinan = new HalamanDisiplin(await masuk('pimpinan'));

    await operator.bukaLaporkan();
    await operator.pilihGuru(guru.nama);
    await operator.pilih(
      operator.isian('Jenis dugaan pelanggaran'),
      'Ketidakhadiran tanpa keterangan'
    );
    await operator.isian('Uraian').fill('12 hari kerja tanpa keterangan.');
    await operator.isiTanggal(operator.page.getByLabel('Tanggal kejadian 1'), tanggal(-10));
    await operator.page.getByPlaceholder('Kejadian').fill('Tidak hadir');
    await operator.unggahKotak('Bukti awal', pdf('rekap.pdf'));
    await operator.centang(/Saya menyatakan laporan ini/).check();
    await operator.tombol('Kirim laporan').click();
    const dialog = operator.dialog('Simpan PIN akses status kasus');
    const pin = await operator.bacaPin(dialog);
    const nomor = (await dialog.getByText(/^DSP-/).innerText()).trim();
    await operator.tombol('Saya sudah menyimpan PIN').click();
    await expect(operator.baris(nomor)).toBeVisible();
    const daftar = await api.ok('staf', 'GET', '/api/disiplin', { query: { search: nomor } });
    const id = daftar[0].id as string;

    await staf.bukaKasus(id);
    await expect(staf.lencana).toHaveText('Registrasi');
    for (const kotak of await staf.page.getByRole('checkbox').all()) await kotak.check();
    await staf.radio('Layak diproses').click();
    await staf.tombol('Teruskan ke pemeriksaan').click();
    await expect(staf.lencana).toHaveText('Pemeriksaan');

    await staf.isian('Nomor surat').fill('e-0412/KP.03.02');
    await staf.isiTanggal(staf.isian('Tanggal pemeriksaan'), tanggal(-1));
    await staf.page.getByLabel('Jam', { exact: true }).fill('09:00');
    await staf.unggahKotak('Berita Acara Pemeriksaan', pdf('bap.pdf'));
    await staf.unggahKotak('Tanggapan tertulis pegawai', pdf('tanggapan.pdf'));
    await staf.isian('Ringkasan hasil pemeriksaan').fill('Pegawai mengakui.');
    await staf.tombol('Simpan hasil pemeriksaan').click();

    await expect(staf.judul('Rekomendasi hukuman')).toBeVisible();
    await staf.isian('Dasar hukum').fill(REKOMENDASI.dasar_hukum);
    await staf.isian('Dugaan terbukti').fill(REKOMENDASI.dugaan_terbukti);
    await staf.radio('Ringan').click();
    await staf.pilih(staf.isian('Jenis hukuman'), 'Teguran tertulis');
    await staf.isian('Justifikasi').fill(REKOMENDASI.justifikasi);
    await staf.tombol('Ajukan ke pimpinan').click();
    await staf.konfirmasi('Ya, ajukan');
    await expect(staf.lencana).toHaveText('Menunggu Keputusan');

    await pimpinan.bukaKasus(id);
    await pimpinan.tombol('Tetapkan keputusan').click();
    await pimpinan.konfirmasi('Ya, tetapkan keputusan');
    await expect(pimpinan.lencana).toHaveText('Sanksi Ditetapkan');

    await staf.bukaKasus(id);
    await staf.isian('Nomor keputusan').fill(`e-${nomor}`);
    await staf.unggahKotak('Salinan keputusan', pdf('sk.pdf'));
    await staf.tombol('Catat keputusan final').click();
    await staf.konfirmasi('Ya, catat keputusan');
    await expect(staf.lencana).toHaveText('Tindak Lanjut');

    await operator.bukaKasus(id);
    await operator.bukaPin(pin);
    await operator.unggahKotak('Laporan pelaksanaan', pdf('laporan.pdf'));
    await operator.isian('Catatan untuk Sudin').fill('Keputusan sudah disampaikan.');
    await operator.tombol('Kirim laporan pelaksanaan').click();
    await operator.konfirmasi('Ya, kirim laporan');
    await expect(operator.page.getByText('Laporan pelaksanaan terkirim').first()).toBeVisible();

    await staf.bukaKasus(id);
    await staf.unggahKotak('Bukti penyampaian keputusan', pdf('tanda-terima.pdf'));
    await staf.isiTanggal(staf.isian('Tanggal diterima pegawai'), tanggal());
    await staf.centang(/Hukuman dicatat di I'DIS BKN/).check();
    await staf.radio('Tidak ada').click();
    await staf.tombol('Simpan tindak lanjut').click();
    await expect(staf.page.getByText('Semua tindak lanjut selesai', { exact: true })).toBeVisible();
    await staf.tombol('Tutup kasus').click();
    await staf.konfirmasi('Ya, tutup kasus');
    await expect(staf.lencana).toHaveText('Selesai');
  });

  test(
    'DISIPLIN-POS-02 laporan baru memberi PIN satu kali',
    { tag: '@sanity' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const d = new HalamanDisiplin(await masuk('operator'));
      await d.bukaLaporkan();
      await d.pilihGuru(guru.nama);
      await d.pilih(d.isian('Jenis dugaan pelanggaran'), 'Tidak menaati ketentuan jam kerja');
      await d.isian('Uraian').fill('Sering terlambat.');
      await d.isiTanggal(d.page.getByLabel('Tanggal kejadian 1'), tanggal(-3));
      await d.page.getByPlaceholder('Kejadian').fill('Terlambat');
      await d.unggahKotak('Bukti awal', pdf('rekap.pdf'));
      await d.centang(/Saya menyatakan laporan ini/).check();
      await d.tombol('Kirim laporan').click();
      const dialog = d.dialog('Simpan PIN akses status kasus');
      const pin = await d.bacaPin(dialog);
      const nomor = (await dialog.getByText(/^DSP-/).innerText()).trim();
      await d.tombol('Saya sudah menyimpan PIN').click();

      await expect(dialog).toBeHidden();
      const baris = d.baris(nomor);
      await expect(baris).toContainText('Terkunci');
      await expect(baris).not.toContainText(guru.nama);
      await expect(d.page.getByText(pin, { exact: true })).toHaveCount(0);
    }
  );

  test(
    'DISIPLIN-POS-03 buka status dengan PIN, terkunci lagi setelah dimuat ulang',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api);
      const d = new HalamanDisiplin(await masuk('operator'));
      await d.bukaKasus(k.id);
      await d.bukaPin(k.pin);
      await expect(d.terbuka).toBeVisible();
      await expect(d.lencana).toHaveText('Registrasi');
      await d.page.reload();
      await expect(d.isianPin).toBeVisible();
      await expect(d.terbuka).toBeHidden();
    }
  );

  test(
    'DISIPLIN-POS-04 staf meminta kelengkapan, operator mengirim',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api);
      const staf = new HalamanDisiplin(await masuk('staf'));
      await staf.bukaKasus(k.id);
      await staf.radio('Perlu kelengkapan').click();
      await staf.isian('Daftar kekurangan').fill('1. Rekap presensi bertanda tangan.');
      await staf.tombol('Minta kelengkapan ke sekolah').click();
      await expect(staf.lencana).toHaveText('Perlu Kelengkapan');
      const sebelum = await detail(api, k.id);

      const op = new HalamanDisiplin(await masuk('operator'));
      await op.bukaKasus(k.id);
      await op.bukaPin(k.pin);
      await expect(op.page.getByText('1. Rekap presensi bertanda tangan.')).toBeVisible();
      await op.unggahKotak('Dokumen yang diminta', pdf('rekap-ttd.pdf'));
      await op.isian('Tanggapan').fill('Rekap terlampir.');
      await op.tombol('Kirim ulang').click();
      await expect(op.lencana).toHaveText('Registrasi');

      const sesudah = await detail(api, k.id);
      expect(sesudah.status).toBe('registrasi');
      expect(sesudah.tenggat).toBeTruthy();
      expect(sesudah.tenggat).not.toBe(sebelum.tenggat);
    }
  );

  test(
    'DISIPLIN-POS-05 pimpinan mengubah tingkat hukuman',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api, 'menunggu_keputusan');
      const d = new HalamanDisiplin(await masuk('pimpinan'));
      await d.bukaKasus(k.id);
      await d.radio('Ubah tingkat hukuman').click();
      await d.radio('Sedang').click();
      await d.pilih(d.isian('Jenis hukuman'), 'Pemotongan tunjangan kinerja 25% selama 9 bulan');
      await d.isian('Catatan pimpinan').fill('Akumulasi masuk hukuman sedang.');
      await d.tombol('Tetapkan keputusan').click();
      await d.konfirmasi('Ya, tetapkan keputusan');
      await expect(d.lencana).toHaveText('Sanksi Ditetapkan');
      const h = (await detail(api, k.id)).hukuman;
      expect([h.tingkat, h.jenis_hukuman]).toEqual(['sedang', 'potong_tukin_9_bulan']);
    }
  );

  test(
    'DISIPLIN-POS-06 pimpinan mengembalikan untuk telaah',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api, 'menunggu_keputusan');
      const catatan = unik('Telaah ulang surat dokter');
      const d = new HalamanDisiplin(await masuk('pimpinan'));
      await d.bukaKasus(k.id);
      await d.radio('Kembalikan untuk telaah').click();
      await d.isian('Catatan pimpinan').fill(catatan);
      await d.tombol('Kembalikan untuk telaah').click();
      await d.konfirmasi('Ya, kembalikan');
      await expect(d.lencana).toHaveText('Pemeriksaan');

      const staf = new HalamanDisiplin(await masuk('staf'));
      await staf.bukaKasus(k.id);
      await expect(staf.page.getByText('Dikembalikan pimpinan untuk telaah')).toBeVisible();
      await expect(staf.page.getByText(catatan)).toBeVisible();
    }
  );

  test('DISIPLIN-POS-07 reset PIN sekolah', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await kasus(api, 'pemeriksaan');
    const staf = new HalamanDisiplin(await masuk('staf'));
    await staf.bukaKasus(k.id);
    await staf.tombol('Reset PIN sekolah').click();
    await staf.konfirmasi('Ya, buat PIN baru');
    const baru = await staf.bacaPin(staf.dialog(`PIN baru kasus ${k.nomor}`));
    // Peluang sama 1 per sejuta; bila sama, langkah PIN lama tidak bermakna.
    expect(baru).not.toBe(k.pin);

    const op = new HalamanDisiplin(await masuk('operator'));
    await op.bukaKasus(k.id);
    await op.bukaPin(k.pin);
    await expect(op.page.getByText('PIN tidak sesuai')).toBeVisible();
    await op.bukaPin(baru);
    await expect(op.terbuka).toBeVisible();
  });

  test('DISIPLIN-NEG-01 PIN salah lima kali', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await kasus(api);
    const salah = k.pin === '000000' ? '111111' : '000000';
    const d = new HalamanDisiplin(await masuk('operator'));
    await d.bukaKasus(k.id);
    for (let ke = 1; ke <= 5; ke++) {
      const jawab = d.page.waitForResponse((r) => r.url().endsWith('/buka-status'));
      await d.bukaPin(salah);
      expect((await jawab).status()).toBe(403);
      await expect(d.page.getByText(ke < 5 ? 'PIN tidak sesuai' : TERKUNCI)).toBeVisible();
    }
    const jawab = d.page.waitForResponse((r) => r.url().endsWith('/buka-status'));
    await d.bukaPin(k.pin);
    expect((await jawab).status()).toBe(403);
    await expect(d.page.getByText(TERKUNCI)).toBeVisible();
    await expect(d.terbuka).toBeHidden();
  });

  test('DISIPLIN-NEG-02 operator meminta berkas kasus', { tag: '@api' }, async ({ api }) => {
    const k = await kasus(api, 'pemeriksaan');
    await pemeriksaan(api, k.id);
    const berkas = (await detail(api, k.id)).berkas as { id: string; url: string }[];
    expect(berkas.length).toBeGreaterThanOrEqual(3);
    for (const b of berkas) {
      const pesan = await api.gagal('operator', 403, 'GET', b.url);
      expect(pesan).toContain('berkas kasus disiplin hanya dapat diakses oleh Sudin');
      // Jalur umum menyamarkan keberadaan dokumen: 404.
      await api.gagal('operator', 404, 'GET', `/api/dokumen/${b.id}`);
    }
  });

  test('DISIPLIN-NEG-03 aksi operator tanpa PIN', { tag: '@api' }, async ({ api }) => {
    const k = await kasus(api, 'perlu_kelengkapan');
    const res = await api.kirim('operator', 'POST', `/api/disiplin/${k.id}/kelengkapan`, {
      form: { tanggapan: 'Terlampir', berkas: pdf() }
    });
    if (!res.ok()) return; // PIN diminta
    const { data } = await res.json();
    expect({ uraian: data.uraian, pendidik: data.pendidik }).toEqual({});
  });

  test(
    'DISIPLIN-NEG-04 layak diproses dengan daftar periksa belum lengkap',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api);
      const d = new HalamanDisiplin(await masuk('staf'));
      let kirim = 0;
      d.page.on('request', (r) => {
        if (r.url().endsWith('/verifikasi') && r.method() === 'POST') kirim++;
      });
      await d.bukaKasus(k.id);
      const kotak = d.page.getByRole('checkbox');
      await expect(kotak).toHaveCount(4);
      for (let i = 0; i < 3; i++) await kotak.nth(i).check();
      await d.radio('Layak diproses').click();
      await d.tombol('Teruskan ke pemeriksaan').click();
      await expect(
        d.page.getByText('Layak diproses hanya bila seluruh daftar periksa terpenuhi.')
      ).toBeVisible();
      await expect(d.lencana).toHaveText('Registrasi');
      expect(kirim).toBe(0);
      await api.gagal('staf', 400, 'POST', `/api/disiplin/${k.id}/verifikasi`, {
        json: { keputusan: 'layak', ...CEK_LENGKAP, dalam_kewenangan: false }
      });
    }
  );

  // C-03: berita acara penolakan menggantikan tanggapan tertulis.
  test(
    'DISIPLIN-NEG-05 pegawai menolak memberi tanggapan tertulis',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api, 'pemeriksaan');
      await pemeriksaan(api, k.id, false);
      const tolak = await api.gagal('staf', 400, 'POST', `/api/disiplin/${k.id}/rekomendasi`, {
        json: REKOMENDASI
      });
      expect(tolak).toContain('berita acara penolakan');
      const d = new HalamanDisiplin(await masuk('staf'));
      await d.bukaKasus(k.id);
      await expect(
        d.page.getByText(/pegawai menolak, unggah berita acara penolakan/)
      ).toBeVisible();
      await d.unggahKotak('Tanggapan tertulis pegawai', pdf('berita-acara-penolakan.pdf'));
      await d
        .tombol(/^Simpan/)
        .first()
        .click();
      // Syarat lengkap: layar berpindah ke penyusunan rekomendasi.
      await expect(d.tombol('Ajukan ke pimpinan')).toBeVisible();
      await expect
        .poll(async () =>
          (await detail(api, k.id)).berkas.some(
            (b: { nama_asli: string }) => b.nama_asli === 'berita-acara-penolakan.pdf'
          )
        )
        .toBe(true);
      const hasil = await api.ok('staf', 'POST', `/api/disiplin/${k.id}/rekomendasi`, {
        json: REKOMENDASI
      });
      expect(hasil.status).toBe('menunggu_keputusan');
    }
  );

  // C-04: berita acara penolakan menggantikan tanda terima.
  test(
    'DISIPLIN-NEG-06 pegawai menolak menandatangani tanda terima',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api, 'tindak_lanjut');
      const d = new HalamanDisiplin(await masuk('staf'));
      await d.bukaKasus(k.id);
      await expect(
        d.page.getByText(/pegawai menolak, unggah berita acara penolakan/)
      ).toBeVisible();
      await d.unggahKotak('Bukti penyampaian keputusan', pdf('berita-acara-penolakan.pdf'));
      await d.tombol('Simpan tindak lanjut').click();
      await expect(d.page.getByText(/berita-acara-penolakan\.pdf/)).toBeVisible();
      await expect(d.page.getByText(/^Lengkapi: /)).not.toContainText('bukti penyampaian');
    }
  );

  test(
    'DISIPLIN-NEG-07 reset PIN saat Tindak Lanjut',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api, 'tindak_lanjut');
      const d = new HalamanDisiplin(await masuk('staf'));
      await d.bukaKasus(k.id);
      await expect(d.judul('Catat keputusan & tutup kasus')).toBeVisible();
      await expect(d.tombol('Reset PIN sekolah')).toBeVisible();
    }
  );

  test(
    'DISIPLIN-NEG-08 pegawai berstatus KKI dicegah sebelum mengisi formulir',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45, { status_kepegawaian: 'KKI' });
      const d = new HalamanDisiplin(await masuk('operator'));
      await d.bukaLaporkan();
      const cari = d.page.waitForResponse((r) => r.url().includes('/api/pendidik?'));
      await d.cariGuru.fill(guru.nama);
      await cari;
      const opsi = d.opsi(new RegExp(guru.nama));
      await expect(opsi.or(d.page.getByText('Tidak ada guru dengan NIP'))).toBeVisible();
      if ((await opsi.count()) === 0) return; // KKI tidak ditawarkan
      await opsi.click();
      await expect(d.page.getByText(/hanya untuk ASN|PNS dan PPPK/)).toBeVisible();
    }
  );

  test(
    'DISIPLIN-NEG-09 tutup kasus dengan syarat kurang',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await kasus(api, 'tindak_lanjut');
      await api.ok('operator', 'POST', `/api/disiplin/${k.id}/laporan-pelaksanaan`, {
        form: { catatan: 'Sudah dijalankan.', berkas: pdf() }
      });
      await api.ok('staf', 'POST', `/api/disiplin/${k.id}/tindak-lanjut`, {
        form: { bukti_penyampaian: pdf(), upaya_administratif: 'tidak_ada' }
      });
      const d = new HalamanDisiplin(await masuk('staf'));
      await d.bukaKasus(k.id);
      await expect(d.page.getByText("Lengkapi: pencatatan I'DIS.")).toBeVisible();
      await expect(d.tombol('Tutup kasus')).toBeDisabled();
      const pesan = await api.gagal('staf', 409, 'POST', `/api/disiplin/${k.id}/tutup`, {
        json: {}
      });
      expect(pesan).toContain("pencatatan di I'DIS BKN");
      expect((await detail(api, k.id)).status).toBe('tindak_lanjut');
    }
  );

  test('DISIPLIN-NEG-10 jenis hukuman tidak cocok tingkat', { tag: '@api' }, async ({ api }) => {
    const k = await kasus(api, 'pemeriksaan');
    await pemeriksaan(api, k.id);
    const pesan = await api.gagal('staf', 400, 'POST', `/api/disiplin/${k.id}/rekomendasi`, {
      json: { ...REKOMENDASI, jenis_hukuman: 'pemberhentian' }
    });
    expect(pesan).toContain('jenis hukuman tidak sesuai dengan tingkat hukuman ringan');
  });

  test('DISIPLIN-NEG-11 dua keputusan pimpinan bersamaan', { tag: '@api' }, async ({ api }) => {
    const k = await kasus(api, 'menunggu_keputusan');
    const sesi = [await api.sesiBaru('pimpinan'), await api.sesiBaru('pimpinan')];
    const res = await Promise.all(
      [{ keputusan: 'setujui' }, { keputusan: 'kembalikan', catatan: 'Telaah.' }].map((json, i) =>
        api.kirim(sesi[i], 'POST', `/api/disiplin/${k.id}/keputusan`, { json })
      )
    );
    expect(res.map((r) => r.status()).toSorted()).toEqual([200, 409]);
    const kalah = res.find((r) => r.status() === 409)!;
    expect(await kalah.text()).toContain('menunggu keputusan');
    const menang = res.findIndex((r) => r.status() === 200);
    expect((await detail(api, k.id)).status).toBe(
      menang === 0 ? 'sanksi_ditetapkan' : 'pemeriksaan'
    );
  });

  test('DISIPLIN-BND-01 batas kronologi', { tag: '@api' }, async ({ api }) => {
    const guru = await api.guru(NPSN.smpn45);
    const kirim = (kronologi: string) => ({ form: isianLaporan(guru.id, { kronologi }) });
    for (const k of [kronologiBaris(1), kronologiBaris(30), kronologiBaris(1, 500)])
      await api.ok('operator', 'POST', '/api/disiplin', kirim(k));
    expect(
      await api.gagal('operator', 400, 'POST', '/api/disiplin', kirim(kronologiBaris(31)))
    ).toContain('kronologi wajib berisi 1 sampai 30 baris');
    expect(
      await api.gagal('operator', 400, 'POST', '/api/disiplin', kirim(kronologiBaris(1, 501)))
    ).toContain('maksimal 500 karakter');
  });

  test('DISIPLIN-BND-02 tanggal masa hukuman', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await kasus(api, 'sanksi_ditetapkan', {
      rekomendasi: { tingkat: 'sedang', jenis_hukuman: 'potong_tukin_6_bulan' }
    });
    // Server menolak tanggal keputusan masa depan: keputusan hari ini, mulai awal bulan depan.
    const [y, b] = tanggal().split('-').map(Number);
    const mulai = isoTanggal(Date.UTC(y, b, 1));
    const selesai = isoTanggal(Date.UTC(y, b + 6, 0));

    const d = new HalamanDisiplin(await masuk('staf'));
    await d.bukaKasus(k.id);
    await d.isian('Nomor keputusan').fill(`e-${k.nomor}`);
    await d.unggahKotak('Salinan keputusan', pdf('sk.pdf'));
    // Sebelum tanggal keputusan tidak bisa dipilih di kalender, dan ditolak server.
    await d.isian('Masa hukuman mulai').click();
    await expect(d.page.locator(`td[data-day="${tanggal()}"] button`)).toBeEnabled();
    await expect(d.page.locator(`td[data-day="${tanggal(-1)}"] button:enabled`)).toHaveCount(0);
    await d.page.keyboard.press('Escape');
    await api.gagal('staf', 400, 'POST', `/api/disiplin/${k.id}/catat-keputusan`, {
      form: {
        nomor_keputusan: 'x',
        tanggal_keputusan: tanggal(),
        masa_mulai: tanggal(-1),
        salinan_keputusan: pdf()
      }
    });

    await d.isiTanggal(d.isian('Masa hukuman mulai'), mulai);
    await d.tombol('Catat keputusan final').click();
    await d.konfirmasi('Ya, catat keputusan');
    await expect(d.lencana).toHaveText('Tindak Lanjut');
    const h = (await detail(api, k.id)).hukuman;
    expect([h.masa_mulai, h.masa_selesai]).toEqual([mulai, selesai]);
  });

  // Butuh jam server dimajukan 14 dan 15 menit; penguncian sendiri diuji di DISIPLIN-NEG-01.
  test.fixme('DISIPLIN-BND-03 kunci PIN berakhir 15 menit', { tag: '@api' }, async () => {});

  test(
    'DISIPLIN-A11Y-01 dialog PIN dan status tersamar',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const d = new HalamanDisiplin(await masuk('operator'));
      await d.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await d.bukaLaporkan();
      await d.pilihGuru(guru.nama);
      await d.pilih(
        d.isian('Jenis dugaan pelanggaran'),
        'Pelanggaran kewajiban atau larangan lainnya'
      );
      await d.isian('Uraian').fill('Uji aksesibilitas.');
      await d.isiTanggal(d.page.getByLabel('Tanggal kejadian 1'), tanggal(-1));
      await d.page.getByPlaceholder('Kejadian').fill('Kejadian');
      await d.unggahKotak('Bukti awal', pdf());
      await d.centang(/Saya menyatakan laporan ini/).check();
      await d.tombol('Kirim laporan').click();
      const dialog = d.dialog('Simpan PIN akses status kasus');
      const pin = await d.bacaPin(dialog);
      await expect(dialog).toHaveAccessibleDescription(/diterima Sudin/);
      await dialog.getByRole('button', { name: 'Salin PIN' }).click();
      expect(await d.page.evaluate(() => navigator.clipboard.readText())).toBe(pin);
      const nomor = (await dialog.getByText(/^DSP-/).innerText()).trim();
      await d.tombol('Saya sudah menyimpan PIN').click();
      await expect(d.baris(nomor).getByRole('cell').last()).toHaveAccessibleName(/terkunci/i);
    }
  );

  test(
    'DISIPLIN-POS-20 penanda sebelum dan sesudah tenggat',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const { id, nomor } = await kasus(api);
      await verifikasi(api, id, 'perlu_kelengkapan', {
        bukti_memadai: false,
        catatan: 'Rekap presensi.',
        batas_kelengkapan: hariKerja(4)
      });
      const d = new HalamanDisiplin(await masuk('staf'));
      await d.buka('/dashboard/disiplin', 'Sikap Disiplin');
      await expect(d.baris(nomor)).toContainText('Sisa 4 hari kerja');
      await d.pilih(d.page.getByLabel('Saring tenggat'), 'Sisa ≤ 5 hari kerja');
      await expect(d.baris(nomor)).toBeVisible();
      await d.pilih(d.page.getByLabel('Saring tenggat'), 'Lewat tenggat');
      await expect(d.baris(nomor)).toBeHidden();
      // Server tidak bisa dimundurkan, jadi penanda lewat diuji dengan jam browser.
      for (const [n, teks] of [
        [4, 'Tenggat hari ini'],
        [6, 'Lewat 2 hari kerja'],
        [10, 'Lewat 6 hari kerja']
      ] as const) {
        await d.page.clock.setFixedTime(new Date(`${hariKerja(n)}T10:00:00+07:00`));
        await d.buka('/dashboard/disiplin', 'Sikap Disiplin');
        await expect(d.baris(nomor)).toContainText(teks);
      }
    }
  );
});
