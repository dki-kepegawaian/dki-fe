import { HalamanArsip } from '../pages/arsip';
import { KEPALA, barisGuru, buatPeriode, xlsx } from '../support/anjab';
import { arsipkan, versiBaru } from '../support/arsip';
import { MB, NPSN, pdf, pdfPalsu, png, tanggal, unik } from '../support/data';
import { penilaian, pegawaiBaru } from '../support/kinerja';
import { buatSurat } from '../support/surat';
import { expect, test } from '../support/test';

const jamWib = () =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Asia/Jakarta'
    }).format(new Date())
  );

test.describe('Arsip Dokumen', () => {
  test('ARSIP-POS-01 arsipkan lalu unggah versi baru', { tag: '@e2e' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const a = new HalamanArsip(await masuk('staf'));
    await a.buka(`/dashboard/arsip?guru=${guru.id}`, 'Arsip kepegawaian guru');
    await a.tautan('Arsipkan dokumen').click();
    const pertama = pdf('pertama.pdf', 2000);
    await a.pilihBerkas(pertama);
    await a.isian('Kategori').selectOption('sk');
    const jenis = unik('SK Pengangkatan');
    await a.isian('Jenis dokumen').fill(jenis);
    await a.simpan.click();
    await expect(a.judul(jenis)).toBeVisible();
    await expect(a.lencana).toHaveText('Versi 1 · terbaru');
    const id = new URL(a.page.url()).pathname.split('/').pop()!;

    await a.tautan('Unggah versi baru').click();
    await expect(a.isian('Dokumen yang diperbarui')).toHaveValue(id);
    await a.pilihBerkas(pdf('kedua.pdf', 3000));
    await a.simpan.click();
    await expect(a.toast('Versi 2 tersimpan')).toBeVisible();
    // Dimuat ulang: tampilan langsung sesudah simpan diperiksa test berikutnya.
    await expect(a.page).toHaveURL(new RegExp(`/arsip/${id}$`));
    await a.page.reload();
    await expect(a.lencana).toHaveText('Versi 2 · terbaru');
    await a.versi(1).getByRole('button', { name: 'Lihat' }).click();
    await expect(a.lencana).toHaveText('Versi 1 · lama');
    const lama = await a.unduh(a.tombol('Unduh'));
    expect(lama.isi.equals(pertama.buffer)).toBe(true);
  });

  test(
    'ARSIP-POS-01 halaman langsung menampilkan versi baru',
    { tag: '@e2e' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const arsip = await arsipkan(api, guru.id);
      const a = new HalamanArsip(await masuk('staf'));
      await a.bukaDetail(arsip.id);
      await a.tautan('Unggah versi baru').click();
      await a.pilihBerkas(pdf('kedua.pdf', 3000));
      await a.simpan.click();
      await expect(a.toast('Versi 2 tersimpan')).toBeVisible();
      await expect(a.lencana).toHaveText('Versi 2 · terbaru');
    }
  );

  test(
    'ARSIP-POS-02 operator mencari dan mengunduh',
    { tag: '@sanity' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const berkas = pdf('dicari.pdf', 2500);
      const arsip = await arsipkan(api, guru.id, { berkas });
      const a = new HalamanArsip(await masuk('operator'));
      await a.buka('/dashboard/arsip', 'Arsip dokumen');
      await a.page.getByPlaceholder('Cari nama dokumen, nomor, atau nama guru').fill(guru.nama);
      const baris = a.baris(guru.nama);
      await expect(baris).toHaveCount(1);
      await expect(baris).toContainText(arsip.jenis_dokumen);
      const hasil = await a.unduh(baris.getByRole('button', { name: 'Unduh' }));
      expect(hasil.isi.equals(berkas.buffer)).toBe(true);
    }
  );

  test('ARSIP-POS-03 aktivitas tercatat di log', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const arsip = await arsipkan(api, guru.id);
    const a = new HalamanArsip(await masuk('staf'));
    const lihat = a.page.waitForResponse((r) => r.url().includes(`/api/arsip/${arsip.id}/unduh`));
    await a.bukaDetail(arsip.id);
    await lihat;
    await a.unduh(a.tombol('Unduh'));
    await versiBaru(api, arsip.id);

    await a.bukaLog(guru.nama);
    for (const aksi of ['Melihat', 'Mengunduh', 'Mengunggah', 'Mengganti versi'])
      await expect(a.baris(aksi).filter({ hasText: guru.nama }).first()).toContainText(
        'Staf Sudin'
      );
    const log = await api.ok('staf', 'GET', '/api/arsip/log', { query: { search: guru.nama } });
    const saya = await api.ok('staf', 'GET', '/api/user/me');
    for (const l of log) expect(l.pengguna).toBe(saya.name);
  });

  test('ARSIP-POS-04 ekspor log CSV', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const arsip = await arsipkan(api, guru.id);
    expect((await api.kirim('staf', 'GET', `/api/arsip/${arsip.id}/unduh`)).ok()).toBe(true);
    const a = new HalamanArsip(await masuk('staf'));
    await a.bukaLog(guru.nama);
    await a.tab(/^Mengunduh/).click();
    await expect(a.tab(/^Mengunduh/)).toHaveAttribute('aria-selected', 'true');
    await expect(a.baris(guru.nama)).toHaveCount(1);
    const hasil = await a.unduh(a.tombol('Ekspor log (CSV)'));
    expect(hasil.nama).toBe('log-arsip.csv');
    const [kepala, ...baris] = hasil.isi.toString('utf8').trim().split(/\r?\n/);
    expect(kepala).toContain('waktu,aksi,versi,pengguna');
    expect(baris).toHaveLength(1);
    expect(baris[0]).toContain('mengunduh');
    expect(baris[0]).toContain(guru.nama);
  });

  test(
    'ARSIP-NEG-01 PNG, PDF palsu, dan berkas di atas 5 MB',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const a = new HalamanArsip(await masuk('staf'));
      await a.bukaBaru(guru.id);
      await a.pilihBerkas(png());
      await expect(a.page.getByText('Dokumen utama: Format harus PDF atau JPG.')).toBeVisible();
      await expect(a.simpan).toBeDisabled();
      await a.pilihBerkas(pdf('besar.pdf', 6 * MB));
      await expect(a.page.getByText('Dokumen utama lebih dari 5 MB')).toBeVisible();
      await expect(a.simpan).toBeDisabled();
      // PDF palsu lolos di peramban; server yang menolak.
      await a.pilihBerkas(pdfPalsu());
      await a.isian('Kategori').selectOption('sk');
      await a.isian('Jenis dokumen').fill('Palsu');
      await a.simpan.click();
      await expect(a.toast('Dokumen belum tersimpan')).toContainText(
        'berkas arsip harus PDF atau JPG'
      );
      const daftar = await api.ok('staf', 'GET', '/api/arsip', {
        query: { pendidik_id: guru.id }
      });
      expect(daftar).toHaveLength(0);
    }
  );

  test(
    'ARSIP-NEG-02 operator memperbarui arsip dari modul lain',
    { tag: '@api' },
    async ({ api }) => {
      // Sumber otomatis dipakai surat final; aturannya sama untuk semua modul, termasuk cuti.
      const s = await buatSurat(api, 'menunggu_ttd');
      await api.ok('staf', 'POST', `/api/surat/${s.id}/final`, { form: { berkas: pdf() } });
      const [arsip] = await api.ok('operator', 'GET', '/api/arsip', {
        query: { pendidik_id: s.guru.id }
      });
      expect(arsip.sumber_modul).toBeTruthy();
      const galat = await api.gagal('operator', 403, 'POST', `/api/arsip/${arsip.id}/versi`, {
        form: { berkas: pdf() }
      });
      expect(galat).toContain('hanya bisa diperbarui oleh Sudin');
    }
  );

  test('ARSIP-NEG-03 berkas lewat jalur dokumen umum', { tag: '@api' }, async ({ api }) => {
    const guru = await api.guru(NPSN.smpn45);
    const arsip = await arsipkan(api, guru.id);
    const detail = await api.ok('staf', 'GET', `/api/arsip/${arsip.id}`);
    const akses = async () => {
      const log = await api.ok('staf', 'GET', '/api/arsip/log', { query: { search: guru.nama } });
      return log.filter((l: { aksi: string }) => ['melihat', 'mengunduh'].includes(l.aksi)).length;
    };
    const sebelum = await akses();
    const res = await api.kirim('staf', 'GET', `/api/dokumen/${detail.versi[0].dokumen.id}`);
    if (res.ok()) expect(await akses()).toBeGreaterThan(sebelum);
    else expect([403, 404]).toContain(res.status());
  });

  test('ARSIP-NEG-04 membuka lampiran', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const arsip = await arsipkan(api, guru.id, { lampiran: pdf('lampiran-uji.pdf') });
    const a = new HalamanArsip(await masuk('staf'));
    await a.bukaDetail(arsip.id);
    await expect(a.page.getByText('lampiran-uji.pdf')).toBeVisible();
    await expect(a.tombol('Lihat lampiran')).toBeVisible();
    const hasil = await a.unduh(a.tombol('Unduh lampiran'));
    expect(hasil.nama).toBe('lampiran-uji.pdf');
    expect(hasil.isi.equals(pdf('lampiran-uji.pdf').buffer)).toBe(true);
    const log = await api.ok('staf', 'GET', '/api/arsip/log', { query: { search: guru.nama } });
    expect(log).toContainEqual(
      expect.objectContaining({ aksi: 'mengunduh', keterangan: 'lampiran' })
    );
  });

  test(
    'ARSIP-NEG-05 operator mengarsipkan dokumen baru',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const a = new HalamanArsip(await masuk('operator'));
      await a.buka('/dashboard/arsip', 'Arsip dokumen');
      await a.tautan('Arsipkan dokumen').click();
      await a.isian('Cari guru').fill(guru.nama);
      const pilih = a.page.getByRole('listitem').filter({ hasText: guru.nama });
      await pilih.getByRole('link', { name: 'Pilih' }).click();
      await a.pilihBerkas(pdf('operator.pdf'));
      await a.isian('Kategori').selectOption('sk');
      const jenis = unik('SK Operator');
      await a.isian('Jenis dokumen').fill(jenis);
      await a.simpan.click();
      await expect(a.judul(jenis)).toBeVisible();
      await expect(a.lencana).toHaveText('Versi 1 · terbaru');

      // Dokumen dari modul lain tetap hanya bisa diganti Sudin.
      const s = await buatSurat(api, 'menunggu_ttd');
      await api.ok('staf', 'POST', `/api/surat/${s.id}/final`, { form: { berkas: pdf() } });
      const [modul] = await api.ok('operator', 'GET', '/api/arsip', {
        query: { pendidik_id: s.guru.id }
      });
      await a.bukaDetail(modul.id);
      await expect(a.judul(modul.jenis_dokumen)).toBeVisible();
      await expect(a.tautan('Unggah versi baru')).toHaveCount(0);
    }
  );

  test('ARSIP-BND-01 saringan log dini hari WIB', { tag: '@api' }, async ({ api }) => {
    // Waktu log diisi server, jadi kasus ini hanya bisa dibuktikan pukul 00.00–06.59 WIB.
    test.skip(jamWib() >= 7, 'butuh jam server antara 00.00 dan 06.59 WIB');
    const guru = await api.guru(NPSN.smpn45);
    await arsipkan(api, guru.id);
    const hari = tanggal();
    const log = await api.ok('staf', 'GET', '/api/arsip/log', {
      query: { search: guru.nama, dari: hari, sampai: hari }
    });
    expect(log).toHaveLength(1);
  });

  test(
    'ARSIP-BND-02 tepat 5 MB dan lebih satu byte',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const pas = pdf('pas.pdf', 5 * MB);
      const lebih = pdf('lebih.pdf', 5 * MB + 1);
      expect([pas.buffer.length, lebih.buffer.length]).toEqual([5 * MB, 5 * MB + 1]);
      const form = { pendidik_id: guru.id, kategori: 'sk', jenis_dokumen: 'Batas' };
      const galat = await api.gagal('staf', 400, 'POST', '/api/arsip', {
        form: { ...form, berkas: lebih }
      });
      expect(galat).toContain('ukuran berkas maksimal 5 MB');

      const a = new HalamanArsip(await masuk('staf'));
      await a.bukaBaru(guru.id);
      await a.pilihBerkas(lebih);
      await expect(a.page.getByText(/melebihi batas 5 MB/)).toBeVisible();
      await a.pilihBerkas(pas);
      await a.isian('Kategori').selectOption('sk');
      await a.isian('Jenis dokumen').fill('Batas');
      await a.simpan.click();
      await expect(a.lencana).toHaveText('Versi 1 · terbaru');
    }
  );

  test(
    'ARSIP-BND-03 sel formula pada rekap Kinerja',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const nama = unik('=1+1 Uji');
      await penilaian(api, 'draf', { pendidik: await pegawaiBaru(api, { nama }) });
      const a = new HalamanArsip(await masuk('staf'));
      await a.buka('/dashboard/kinerja-p3k', 'Unggah dokumen bertanda tangan');
      const csv = (await a.unduh(a.tombol('Unduh rekap'))).isi.toString('utf8');
      expect(csv).toContain(nama);
      expect(csv).toContain(`"'${nama}"`);
    }
  );

  test(
    'ARSIP-BND-03 sel formula pada daftar usulan KP',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const KP = '/api/kenaikan-pangkat';
      const nama = unik('=1+1 Uji');
      const guru = await api.guru(NPSN.smpn45, { nama, tmt_golongan: '2018-04-01' });
      const syarat = await api.ok('operator', 'GET', `${KP}/persyaratan`);
      const kode: string[] = syarat.map((s: { kode: string }) => s.kode);
      const berkas: Record<string, string> = {};
      for (const k of kode)
        berkas[k] = (
          await api.ok('operator', 'POST', `${KP}/berkas`, { form: { berkas: pdf() } })
        ).id;
      const usul = await api.ok('operator', 'POST', KP, {
        json: { pendidik_id: guru.id, berkas }
      });
      await api.ok('staf', 'POST', `${KP}/${usul.id}/verifikasi`, {
        json: { penilaian: kode.map((jenis) => ({ jenis, valid: true })) }
      });
      const a = new HalamanArsip(await masuk('staf'));
      await a.page.goto('/dashboard/kenaikan-pangkat/kirim-bkd');
      await expect(a.page.getByText(nama).first()).toBeVisible();
      const csv = (await a.unduh(a.tombol('Unduh daftar usulan'))).isi.toString('utf8');
      expect(csv).toContain(nama);
      expect(csv).toContain(`"'${nama}"`);
    }
  );

  // Rekap Anjab hanya berisi data sekolah seed (tanpa nama guru), jadi yang diuji daftar galat.
  test(
    'ARSIP-BND-03 sel formula pada daftar galat Anjab',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const periode = await buatPeriode(api);
      const salah = barisGuru();
      salah[1] = '=1+1';
      const a = new HalamanArsip(await masuk('staf'));
      await a.page.goto(`/dashboard/anjab/periode/${periode.id}/impor`);
      await a.pilihBerkas(
        xlsx({ Sekolah: [KEPALA.Sekolah], Rombel: [KEPALA.Rombel], Guru: [KEPALA.Guru, salah] })
      );
      const csv = (await a.unduh(a.tombol('Unduh daftar galat'))).isi.toString('utf8');
      expect(csv).toContain('=1+1');
      expect(csv).toContain("'=1+1");
    }
  );

  test('ARSIP-A11Y-01 riwayat versi terbaca', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const arsip = await arsipkan(api, guru.id);
    await versiBaru(api, arsip.id);
    const a = new HalamanArsip(await masuk('staf'));
    await a.bukaDetail(arsip.id);
    await expect(a.versi(2)).toContainText('Aktif');
    await a.versi(1).getByRole('button', { name: 'Lihat' }).focus();
    await a.page.keyboard.press('Enter');
    await expect(a.versi(1)).toContainText('Dilihat');
    await expect(a.versi(2).getByRole('button', { name: 'Aktif' })).toBeVisible();
    await expect(a.lencana).toHaveText('Versi 1 · lama');
  });
});
