import { readFile } from 'node:fs/promises';
import { HalamanSurat } from '../pages/surat';
import { MB, NPSN, digitUnik, nipUnik, pdf, png, tanggal, unik } from '../support/data';
import { JENIS_SURAT, buatSurat, isianSurat, teksPdf } from '../support/surat';
import { expect, test } from '../support/test';

const POLA_NOMOR = (tahun: number) => new RegExp(`^\\d{4,}/PK\\.01\\.02/${tahun}$`);
const tahunIni = () => Number(tanggal().slice(0, 4));

test.describe('Generator Surat', () => {
  test('SURAT-POS-01 alur sampai diserahkan', { tag: '@e2e' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const s = new HalamanSurat(await masuk('staf'));
    await s.buka('/dashboard/surat', 'Pilih jenis surat');
    await s.tautan(/^Surat keterangan aktif mengajar/).click();
    await s.cariGuru(guru.nip);
    await expect(s.ditemukan).toBeVisible();
    await s.isian('Perihal').fill('Keterangan aktif mengajar');
    await s.tombol('Pratinjau surat').click();
    await expect(s.judul('Pratinjau surat')).toBeVisible();
    await expect(s.lencana).toHaveText('Draf');
    const id = new URL(s.page.url()).pathname.split('/').pop()!;
    await s.tombol('Simpan & buat dokumen').click();
    await expect(s.lencana).toHaveText('Menunggu TTD');
    await s.pilihPindai(pdf('ttd.pdf'));
    await s.tombol('Unggah & tetapkan Final').click();
    await s.konfirmasi('Ya, tetapkan Final');
    await expect(s.lencana).toHaveText('Final');
    await s.centang('Serahkan surat ke guru/sekolah').check();
    await s.tombol('Tandai sudah diserahkan').click();
    await s.konfirmasi('Ya, tandai diserahkan');
    await expect(s.page.getByText(/^Sudah diserahkan ·/)).toBeVisible();

    const surat = await api.ok('staf', 'GET', `/api/surat/${id}`);
    expect(surat.diserahkan_at).toBeTruthy();
    const arsip = await api.ok('staf', 'GET', '/api/arsip', { query: { pendidik_id: guru.id } });
    expect(arsip.map((a: { nomor: string }) => a.nomor)).toContain(surat.nomor);
  });

  test(
    'SURAT-POS-02 simpan draf dengan nomor otomatis',
    { tag: '@sanity' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const s = new HalamanSurat(await masuk('staf'));
      await s.bukaBaru('aktif_mengajar');
      await s.cariGuru(guru.nip);
      await expect(s.ditemukan).toBeVisible();
      await s.isian('Perihal').fill('Draf nomor otomatis');
      await s.tombol('Simpan draf').click();
      await expect(s.toast('Draf surat tersimpan')).toBeVisible();
      await expect(s.isian('Nomor surat')).toHaveValue(POLA_NOMOR(tahunIni()));
    }
  );

  test('SURAT-POS-03 lima jenis surat menjadi PDF', { tag: '@regression' }, async ({ api }) => {
    const guru = await api.guru(NPSN.smpn45);
    for (const [jenis, [, judul]] of Object.entries(JENIS_SURAT)) {
      const surat = await api.ok('staf', 'POST', '/api/surat', {
        json: isianSurat(guru.id, { jenis })
      });
      const res = await api.kirim('staf', 'GET', `/api/surat/${surat.id}/pratinjau`);
      expect(res.status(), jenis).toBe(200);
      const teks = teksPdf(await res.body());
      for (const bagian of [judul, guru.nama, guru.nip.slice(0, 8), surat.nomor])
        expect(teks, jenis).toContain(bagian);
    }
  });

  test('SURAT-POS-04 batalkan surat', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await buatSurat(api, 'menunggu_ttd');
    const alasan = unik('Pejabat meminta revisi');
    const s = new HalamanSurat(await masuk('staf'));
    await s.bukaSurat(k.id);
    await s.tombol('Batalkan surat').click();
    await s.isian('Alasan pembatalan', s.dialog()).fill(alasan);
    await s.konfirmasi('Ya, batalkan surat');
    await expect(s.lencana).toHaveText('Dibatalkan');
    await expect(s.page.getByText(alasan)).toBeVisible();

    const lain = await buatSurat(api);
    expect(lain.nomor).not.toBe(k.nomor);
    await api.gagal('staf', 409, 'POST', '/api/surat', {
      json: isianSurat(lain.guru.id, { nomor: k.nomor })
    });
  });

  test(
    'SURAT-POS-05 admin membuat surat lintas wilayah',
    { tag: '@regression' },
    async ({ api }) => {
      for (const [npsn, wilayah] of [
        [NPSN.smpn45, 'Jakarta Barat'],
        [NPSN.smpn1Js, 'Jakarta Selatan']
      ]) {
        const guru = await api.guru(npsn);
        const surat = await api.ok('admin', 'POST', '/api/surat', { json: isianSurat(guru.id) });
        expect(surat.kop).toContain(wilayah);
        const res = await api.kirim('admin', 'GET', `/api/surat/${surat.id}/pratinjau`);
        expect(teksPdf(await res.body())).toContain(wilayah.toUpperCase());
      }
    }
  );

  test(
    'SURAT-NEG-01 nomor manual sudah dipakai',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const nomor = `M${digitUnik(10)}/PK.01.02`;
      await buatSurat(api, 'draf', { nomor });
      const guru = await api.guru(NPSN.smpn45);
      const s = new HalamanSurat(await masuk('staf'));
      await s.bukaBaru('aktif_mengajar');
      await s.cariGuru(guru.nip);
      await expect(s.ditemukan).toBeVisible();
      await s.isian('Perihal').fill('Nomor ganda');
      await s.isian('Nomor surat').fill(nomor);
      await s.tombol('Simpan draf').click();
      await expect(s.kotak('Nomor surat')).toContainText(`nomor surat ${nomor} sudah dipakai`);
    }
  );

  test(
    'SURAT-NEG-02 pindaian bukan PDF atau di atas 5 MB',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await buatSurat(api, 'menunggu_ttd');
      const s = new HalamanSurat(await masuk('staf'));
      await s.bukaSurat(k.id);
      await expect(s.lencana).toHaveText('Menunggu TTD');
      await s.pilihPindai({ ...png('foto.jpg'), mimeType: 'image/jpeg' });
      await expect(s.page.getByText('Hasil pindai harus berupa PDF.')).toBeVisible();
      await s.pilihPindai(pdf('besar.pdf', 6 * MB));
      await expect(s.page.getByText(/melebihi batas 5 MB\./)).toBeVisible();
      await expect(s.tombol('Unggah & tetapkan Final')).toBeDisabled();
      expect((await api.ok('staf', 'GET', `/api/surat/${k.id}`)).status).toBe('menunggu_ttd');
    }
  );

  test(
    'SURAT-NEG-03 potongan NIP tidak memilih guru',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const nip = nipUnik('77');
      await api.guru(NPSN.smpn45, { nip });
      const s = new HalamanSurat(await masuk('staf'));
      await s.bukaBaru('aktif_mengajar');
      const cari = s.page.waitForResponse((r) => r.url().includes('/api/pendidik?'));
      await s.cariGuru(nip.slice(0, 10));
      await cari;
      // Hanya disarankan di dropdown; gurunya belum terpilih sampai diklik.
      await expect(s.page.getByRole('option').first()).toBeVisible();
      await expect(s.ditemukan).toBeHidden();
    }
  );

  test('SURAT-NEG-04 guru KKI tanpa NIP', { tag: '@regression' }, async ({ api, masuk }) => {
    const kki = { status_kepegawaian: 'KKI', nip: null, pangkat: '', golongan: '' };
    const nikki = digitUnik(12);
    const guru = await api.guru(NPSN.smpn45, { ...kki, nikki });
    const s = new HalamanSurat(await masuk('staf'));
    await s.bukaBaru('aktif_mengajar');
    await s.cariGuru(guru.nama);
    await expect(s.ditemukan).toBeHidden();
    await s.opsi(new RegExp(guru.nama)).click();
    await expect(s.ditemukan).toBeVisible();
    await s.isian('Perihal').fill('Keterangan aktif mengajar');
    await s.tombol('Pratinjau surat').click();
    await expect(s.judul('Pratinjau surat')).toBeVisible();

    const teks = async (id: string) =>
      teksPdf(await (await api.kirim('staf', 'GET', `/api/surat/${id}/pratinjau`)).body()).split(
        '\n'
      );
    const isi = await teks(new URL(s.page.url()).pathname.split('/').pop()!);
    expect(isi).toEqual(expect.arrayContaining([guru.nama, 'NIKKI', nikki]));
    expect(isi).not.toContain('NIP');

    // Tanpa NIP dan NIKKI, barisnya dihilangkan.
    const tanpa = await api.guru(NPSN.smpn45, kki);
    const surat = await api.ok('staf', 'POST', '/api/surat', { json: isianSurat(tanpa.id) });
    const polos = await teks(surat.id);
    expect(polos).toContain(tanpa.nama);
    for (const label of ['NIP', 'NIKKI']) expect(polos).not.toContain(label);
  });

  test('SURAT-NEG-05 mengubah surat final', { tag: '@api' }, async ({ api }) => {
    const k = await buatSurat(api, 'menunggu_ttd');
    await api.ok('staf', 'POST', `/api/surat/${k.id}/final`, { form: { berkas: pdf() } });
    const sebelum = await api.ok('staf', 'GET', `/api/surat/${k.id}`);
    await api.gagal('staf', 409, 'PUT', `/api/surat/${k.id}`, {
      json: { perihal: 'Diubah', tanggal_surat: tanggal() }
    });
    await api.gagal('staf', 409, 'POST', `/api/surat/${k.id}/batal`, { json: { alasan: 'uji' } });
    const sesudah = await api.ok('staf', 'GET', `/api/surat/${k.id}`);
    expect([sesudah.status, sesudah.perihal]).toEqual(['final', sebelum.perihal]);
  });

  test('SURAT-NEG-06 operator membuka API surat', { tag: '@api' }, async ({ api }) => {
    const guru = await api.guru(NPSN.smpn45);
    await api.gagal('operator', 403, 'GET', '/api/surat');
    await api.gagal('operator', 403, 'POST', '/api/surat', { json: isianSurat(guru.id) });
  });

  test('SURAT-NEG-07 dua staf menyimpan bersamaan', { tag: '@api' }, async ({ api }) => {
    const guru = await api.guru(NPSN.smpn45);
    const sesi = [await api.sesiBaru('staf'), await api.sesiBaru('staf')];
    const [a, b] = await Promise.all(
      sesi.map((s) => api.ok(s, 'POST', '/api/surat', { json: isianSurat(guru.id) }))
    );
    expect(a.nomor).not.toBe(b.nomor);
    for (const n of [a.nomor, b.nomor]) expect(n).toMatch(POLA_NOMOR(tahunIni()));
  });

  test(
    'SURAT-BND-01 kosongkan nomor dan ganti tahun pada draf',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await buatSurat(api);
      const tahun = tahunIni() + 1;
      const s = new HalamanSurat(await masuk('staf'));
      await s.bukaSurat(k.id, true);
      await s.isian('Nomor surat').fill('');
      await s.isiTanggal(s.isian('Tanggal surat'), `${tahun}-01-15`);
      await s.tombol('Simpan draf').click();
      await expect(s.toast('Draf surat tersimpan')).toBeVisible();
      await expect(s.isian('Nomor surat')).toHaveValue(POLA_NOMOR(tahun));
    }
  );

  test('SURAT-BND-02 batas panjang isian', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const batas = {
      perihal: 'p'.repeat(300),
      nomor: `N${digitUnik(49)}`,
      keterangan: 'k'.repeat(2000)
    };
    const surat = await api.ok('staf', 'POST', '/api/surat', { json: isianSurat(guru.id, batas) });
    for (const [kolom, nilai] of Object.entries(batas))
      await api.gagal('staf', 400, 'POST', '/api/surat', {
        json: isianSurat(guru.id, { [kolom]: nilai + '1' })
      });
    await api.gagal('staf', 400, 'POST', `/api/surat/${surat.id}/batal`, {
      json: { alasan: 'a'.repeat(1001) }
    });

    const s = new HalamanSurat(await masuk('staf'));
    await s.bukaBaru('aktif_mengajar');
    for (const [label, maks] of [
      ['Perihal', 300],
      ['Nomor surat', 50],
      ['Keterangan', 2000]
    ] as const) {
      await s.isian(label).fill('x'.repeat(maks + 1));
      await expect(s.isian(label)).toHaveValue('x'.repeat(maks));
    }
    await s.bukaSurat(surat.id);
    await s.tombol('Batalkan surat').click();
    const alasan = s.isian('Alasan pembatalan', s.dialog());
    await alasan.fill('a'.repeat(1001));
    await expect(alasan).toHaveValue('a'.repeat(1000));
    await s.konfirmasi('Ya, batalkan surat');
    await expect(s.lencana).toHaveText('Dibatalkan');
  });

  test(
    'SURAT-A11Y-01 pratinjau PDF berjudul dan bisa diunduh',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await buatSurat(api);
      const s = new HalamanSurat(await masuk('staf'));
      await s.bukaSurat(k.id);
      await expect(
        s.page.getByRole('group', { name: `Pratinjau ${JENIS_SURAT.aktif_mengajar[0]}` })
      ).toBeVisible();
      // Layar draf tidak punya tombol unduh sendiri; jalur unduh ada sesudah dokumen dibuat.
      await s.tombol('Simpan & buat dokumen').click();
      const unduhan = s.page.waitForEvent('download');
      await s.tombol('Unduh PDF untuk dicetak').click();
      const isi = await readFile(await (await unduhan).path());
      expect(isi.subarray(0, 4).toString()).toBe('%PDF');
    }
  );

  test('SURAT-POS-20 unduh Word dari surat', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await buatSurat(api);
    const s = new HalamanSurat(await masuk('staf'));
    await s.bukaSurat(k.id);
    for (const langkah of ['draf', 'menunggu_ttd']) {
      const unduhan = s.page.waitForEvent('download', (d) =>
        d.suggestedFilename().endsWith('.docx')
      );
      await s.tombol('Unduh Word').click();
      const d = await unduhan;
      expect((await readFile(await d.path())).subarray(0, 2).toString(), langkah).toBe('PK');
      if (langkah === 'draf') await s.tombol('Simpan & buat dokumen').click();
      await expect(s.lencana).toHaveText('Menunggu TTD');
    }
  });

  test(
    'SURAT-POS-21 surat tugas untuk dua guru',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const [satu, dua] = [await api.guru(NPSN.smpn45), await api.guru(NPSN.smpn45)];
      const s = new HalamanSurat(await masuk('staf'));
      await s.buka('/dashboard/surat', 'Pilih jenis surat');
      await s.tautan(/^Surat tugas/).click();
      await s.cariGuru(satu.nip);
      await expect(s.ditemukan).toBeVisible();
      await s.isian('Tambah guru lain').fill(dua.nip);
      await expect(s.tombol(`Hapus ${dua.nama}`)).toBeVisible();
      await s.isian('Perihal').fill('Pendampingan ANBK');
      await s.tombol('Pratinjau surat').click();
      await expect(s.judul('Pratinjau surat')).toBeVisible();
      const id = new URL(s.page.url()).pathname.split('/').pop()!;
      const teks = teksPdf(
        await (await api.kirim('staf', 'GET', `/api/surat/${id}/pratinjau`)).body()
      );
      for (const g of [satu, dua]) expect(teks).toContain(g.nama);

      await s.tombol('Simpan & buat dokumen').click();
      await s.pilihPindai(pdf('ttd.pdf'));
      await s.tombol('Unggah & tetapkan Final').click();
      await s.konfirmasi('Ya, tetapkan Final');
      await expect(s.lencana).toHaveText('Final');
      for (const g of [satu, dua])
        expect(
          await api.ok('operator', 'GET', '/api/arsip', { query: { pendidik_id: g.id } })
        ).toHaveLength(1);
    }
  );

  test('SURAT-POS-22 staf menambah jenis surat', { tag: '@regression' }, async ({ api, masuk }) => {
    const label = unik('Surat Undangan');
    const s = new HalamanSurat(await masuk('staf'));
    await s.buka('/dashboard/surat', 'Pilih jenis surat');
    await s.tombol('Tambah jenis surat').click();
    const d = s.dialog();
    await s.isian('Nama jenis surat', d).fill(label);
    await s.isian('Judul di dokumen', d).fill('SURAT UNDANGAN');
    await s.isian('Kalimat pembuka', d).fill('Dengan ini mengundang:');
    await s.isian('Kalimat penutup', d).fill('Demikian undangan ini.');
    await s.tombol('Simpan jenis surat').click();
    await expect(s.toast('Jenis surat tersimpan')).toBeVisible();
    await expect(s.tautan(new RegExp(`^${label}`))).toBeVisible();

    const jenis = (await api.ok('staf', 'GET', '/api/surat/jenis')).find(
      (j: { label: string }) => j.label === label
    );
    const guru = await api.guru(NPSN.smpn45);
    const surat = await api.ok('staf', 'POST', '/api/surat', {
      json: isianSurat(guru.id, { jenis: jenis.kode })
    });
    const res = await api.kirim('staf', 'GET', `/api/surat/${surat.id}/pratinjau`);
    expect(teksPdf(await res.body())).toContain('SURAT UNDANGAN');
    // Jenis ini hanya untuk satu guru.
    await api.gagal('staf', 400, 'POST', '/api/surat', {
      json: isianSurat(guru.id, {
        jenis: jenis.kode,
        pendidik_lain: [(await api.guru(NPSN.smpn45)).id]
      })
    });
    await api.ok('staf', 'PUT', `/api/surat/jenis/${jenis.kode}`, {
      json: { ...jenis, aktif: false }
    });
  });
});
