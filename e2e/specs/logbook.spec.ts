import { HalamanLogbook } from '../pages/logbook';
import { MB, NPSN, pdf, pdfPalsu, png, tanggal } from '../support/data';
import { pegawaiBaru } from '../support/kinerja';
import { LOGBOOK, ajukan, bulanIsi, bulanLalu, entri } from '../support/logbook';
import { LOGBOOK_AKTIF } from '../../src/features/kinerja-p3k/api/logbook';
import { expect, test } from '../support/test';

// Nomor TC mengikuti lembar QA "MasterSheet Project Kepegawaian".
test.describe('Logbook harian P3K Paruh Waktu', () => {
  // Layarnya disembunyikan; hanya API-nya yang tetap diuji sampai dipakai lagi.
  test.beforeEach(() => {
    test.skip(!LOGBOOK_AKTIF && !test.info().tags.includes('@api'), 'layar logbook disembunyikan');
  });

  test('LOGBOOK-NEG-03 layar logbook tersembunyi', { tag: '@api' }, async ({ masuk }) => {
    test.skip(LOGBOOK_AKTIF, 'layar logbook ditampilkan');
    const op = new HalamanLogbook(await masuk('operator'));
    await op.buka('/dashboard/kinerja-p3k', 'Nilai kinerja P3K Paruh Waktu');
    await expect(op.tombol('Logbook harian')).toHaveCount(0);
    const res = await op.page.goto('/dashboard/kinerja-p3k/logbook');
    expect(res?.status()).toBe(404);
  });

  test(
    'LOGBOOK-POS-01 catat, ajukan, dan verifikasi (TC-KIN-02, 05)',
    { tag: '@e2e' },
    async ({ api, masuk }) => {
      const p = await pegawaiBaru(api);
      const bulan = tanggal().slice(0, 7);
      const op = new HalamanLogbook(await masuk('operator'));
      await op.buka('/dashboard/kinerja-p3k', 'Nilai kinerja P3K Paruh Waktu');
      await op.tombol('Logbook harian').click();
      await expect(op.judul('Logbook harian')).toBeVisible();
      await op.isian('Pegawai').fill(p.nama);
      await op.baris(p.nama).getByRole('link', { name: 'Buka' }).click();
      await expect(op.judul(p.nama)).toBeVisible();

      await op.tombol('Tambah logbook').click();
      await op.isi({
        tanggal: tanggal(),
        uraian: 'Menata ruang arsip',
        capaian: '2 lemari selesai',
        bukti: png('foto.png')
      });
      await op.simpan();
      const baris = op.baris('Menata ruang arsip');
      await expect(baris).toContainText('Draf');
      await expect(baris).toContainText('Ada');
      await op.tombol('Ajukan ke Sudin (1)').click();
      await op.dialog().getByRole('button', { name: 'Ya, ajukan' }).click();
      await expect(baris).toContainText('Diajukan');

      const staf = new HalamanLogbook(await masuk('staf'));
      await staf.bukaPegawai(p.id, bulan);
      const barisStaf = staf.baris('Menata ruang arsip');
      await barisStaf.getByRole('button', { name: 'Periksa' }).click();
      const berkas = staf.page.waitForResponse((r) => r.url().includes('/api/dokumen/'));
      await staf.dialog().getByRole('button', { name: 'Lihat bukti' }).click();
      expect((await berkas).status()).toBe(200);
      await staf.page.bringToFront();
      await staf.dialog().getByRole('button', { name: 'Setujui' }).click();
      await expect(staf.dialog().getByText('Pilih nilai 1–5.')).toBeVisible();
      await staf.pilih(staf.isian('Nilai', staf.dialog()), /^4/);
      await staf.dialog().getByRole('button', { name: 'Setujui' }).click();
      await expect(barisStaf).toContainText('Terverifikasi');

      await op.page.reload();
      await expect(baris).toContainText('Terverifikasi');
      await expect(baris.getByRole('button')).toHaveText(['Lihat']);
      const [e] = (await bulanIsi(api, p.id, bulan)).entri;
      expect(e.nilai).toBe(4);
      await api.gagal('operator', 409, 'PUT', `${LOGBOOK}/${e.id}`, {
        form: { tanggal: tanggal(), kehadiran: 'hadir', uraian: 'x', capaian: 'x' }
      });
      await api.gagal('operator', 409, 'DELETE', `${LOGBOOK}/${e.id}`);
      await api.gagal('staf', 409, 'POST', `${LOGBOOK}/${e.id}/setujui`, { json: { nilai: 1 } });
    }
  );

  test(
    'LOGBOOK-POS-02 ubah dan hapus draf (TC-KIN-03)',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = await pegawaiBaru(api);
      const e = await entri(api, p.id);
      const op = new HalamanLogbook(await masuk('operator'));
      await op.bukaPegawai(p.id, bulanLalu());
      await op.baris('Mengarsipkan').getByRole('button', { name: 'Ubah' }).click();
      await op.isi({ uraian: 'Menyusun daftar hadir', bukti: pdf('baru.pdf') });
      await op.simpan();
      await expect(op.baris('Menyusun daftar hadir')).toBeVisible();
      const [baru] = (await bulanIsi(api, p.id)).entri;
      expect(baru.bukti.nama_asli).toBe('baru.pdf');
      await api.gagal('operator', 404, 'GET', e.bukti.url);

      await op.tombol(/^Hapus logbook/).click();
      await op.dialog().getByRole('button', { name: 'Ya, hapus' }).click();
      await expect(op.toast('Logbook dihapus')).toBeVisible();
      await expect(op.page.getByText(/^Belum ada logbook/)).toBeVisible();
      expect((await bulanIsi(api, p.id)).entri).toHaveLength(0);
    }
  );

  test(
    'LOGBOOK-NEG-01 isian kosong dan bukti tidak sah (TC-KIN-04)',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = await pegawaiBaru(api);
      const op = new HalamanLogbook(await masuk('operator'));
      await op.bukaPegawai(p.id, bulanLalu());
      await op.tombol('Tambah logbook').click();
      await op.isi({ tanggal: '' });
      await op.simpan();
      const d = op.dialog();
      for (const pesan of ['Isi tanggal.', 'Isi uraian kegiatan.', 'Isi capaian.'])
        await expect(d.getByText(pesan)).toBeVisible();
      const isi = { tanggal: `${bulanLalu()}-03`, uraian: 'Piket', capaian: 'Selesai' };
      await op.isi({ ...isi, bukti: { ...pdfPalsu('catatan.txt'), mimeType: 'text/plain' } });
      await op.simpan();
      await expect(d.getByText('Bukti harus berupa PDF, JPG, atau PNG.')).toBeVisible();
      await op.isi({ bukti: pdf('besar.pdf', 10 * MB + 1) });
      await op.simpan();
      await expect(d.getByText('Ukuran bukti lebih dari 10 MB.')).toBeVisible();
      // Isi berkas diperiksa server walau namanya .pdf.
      await op.isi({ bukti: pdfPalsu() });
      await op.simpan();
      await expect(op.toast('Logbook gagal disimpan')).toContainText('harus PDF, JPG, atau PNG');
      expect((await bulanIsi(api, p.id)).entri).toHaveLength(0);
    }
  );

  test(
    'LOGBOOK-POS-03 dikembalikan, diperbaiki, dinilai ulang (TC-KIN-06)',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = await pegawaiBaru(api);
      const e = await entri(api, p.id);
      await ajukan(api, p.id);
      const staf = new HalamanLogbook(await masuk('staf'));
      await staf.bukaPegawai(p.id, bulanLalu());
      await staf.tombol('Periksa').click();
      await staf.dialog().getByRole('button', { name: 'Kembalikan' }).click();
      await expect(staf.dialog().getByText(/^Isi catatan agar/)).toBeVisible();
      await staf.isian('Catatan perbaikan', staf.dialog()).fill('Foto buram');
      await staf.dialog().getByRole('button', { name: 'Kembalikan' }).click();
      await expect(staf.baris('Mengarsipkan')).toContainText('Perlu Perbaikan');

      const op = new HalamanLogbook(await masuk('operator'));
      await op.bukaPegawai(p.id, bulanLalu());
      await expect(op.baris('Mengarsipkan')).toContainText('Catatan Sudin: Foto buram');
      await op.tombol('Perbaiki').click();
      await op.isi({ bukti: png('jelas.png') });
      await op.simpan();
      await op.tombol('Ajukan ke Sudin (1)').click();
      await op.dialog().getByRole('button', { name: 'Ya, ajukan' }).click();
      await expect(op.baris('Mengarsipkan')).toContainText('Diajukan');
      const hasil = await api.ok('staf', 'POST', `${LOGBOOK}/${e.id}/setujui`, {
        json: { nilai: 5 }
      });
      expect(hasil).toMatchObject({ status: 'terverifikasi', nilai: 5, catatan: '' });
    }
  );

  test(
    'LOGBOOK-POS-04 rekap bulan dengan libur dan cuti (TC-EDGE-13, TC-KIN-07)',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = await pegawaiBaru(api);
      const b = bulanLalu();
      const hari = [
        await entri(api, p.id, { tanggal: `${b}-02` }),
        await entri(api, p.id, { tanggal: `${b}-03` }),
        await entri(api, p.id, { tanggal: `${b}-04`, kehadiran: 'cuti', uraian: '', capaian: '' }),
        await entri(api, p.id, { tanggal: `${b}-05`, kehadiran: 'sakit', uraian: '', capaian: '' }),
        await entri(api, p.id, { tanggal: `${b}-06`, kehadiran: 'libur', uraian: '', capaian: '' })
      ];
      expect((await ajukan(api, p.id)).jumlah).toBe(5);
      for (const [i, nilai] of [4, 5, null, null].entries())
        await api.ok('staf', 'POST', `${LOGBOOK}/${hari[i].id}/setujui`, { json: { nilai } });

      const [r] = await api.ok('staf', 'GET', `${LOGBOOK}/rekap`, {
        query: { bulan: b, search: p.nama }
      });
      expect(r).toMatchObject({
        hadir: 2,
        izin: 0,
        cuti: 1,
        sakit: 1,
        libur: 1,
        diajukan: 1,
        terverifikasi: 4,
        rata_nilai: 4.5
      });
      const staf = new HalamanLogbook(await masuk('staf'));
      await staf.buka(`/dashboard/kinerja-p3k/logbook?bulan=${b}`, 'Logbook harian');
      await staf.isian('Pegawai').fill(p.nama);
      await expect(staf.baris(p.nama)).toContainText('Cuti 1 · Sakit 1 · Libur 1');
      await expect(staf.baris(p.nama)).toContainText('4,5');
      // Bulan tanpa catatan: nol dan strip, bukan NaN.
      await staf.isiBulan(staf.isian('Bulan'), '2025-01');
      await expect(staf.baris(p.nama)).not.toContainText('4,5');
      await expect(staf.baris(p.nama)).not.toContainText('NaN');
    }
  );

  test('LOGBOOK-NEG-02 aturan dan hak akses', { tag: '@api' }, async ({ api }) => {
    const p = await pegawaiBaru(api);
    const e = await entri(api, p.id);
    const form = {
      pendidik_id: p.id,
      tanggal: `${bulanLalu()}-05`,
      kehadiran: 'hadir',
      uraian: 'a',
      capaian: 'b'
    };
    expect(await api.gagal('operator', 409, 'POST', LOGBOOK, { form })).toContain('tanggal ini');
    await api.gagal('operator', 400, 'POST', LOGBOOK, { form: { ...form, tanggal: tanggal(1) } });
    await api.gagal('operator', 400, 'POST', LOGBOOK, { form: { ...form, uraian: ' ' } });
    await api.gagal('staf', 403, 'POST', LOGBOOK, { form });
    const pns = await api.guru(NPSN.smpn45);
    expect(
      await api.gagal('operator', 400, 'POST', LOGBOOK, { form: { ...form, pendidik_id: pns.id } })
    ).toContain('PPPK Paruh Waktu');

    const setujui = `${LOGBOOK}/${e.id}/setujui`;
    await api.gagal('staf', 409, 'POST', setujui, { json: { nilai: 4 } }); // masih draf
    await ajukan(api, p.id);
    await api.gagal('operator', 400, 'POST', `${LOGBOOK}/ajukan`, {
      json: { pendidik_id: p.id, bulan: bulanLalu() }
    });
    await api.gagal('operator', 403, 'POST', setujui, { json: { nilai: 5 } });
    await api.gagal('pimpinan', 403, 'POST', setujui, { json: { nilai: 5 } });
    await api.gagal('stafJs', 404, 'POST', setujui, { json: { nilai: 5 } });
    for (const nilai of [0, 6, null])
      await api.gagal('staf', 400, 'POST', setujui, { json: { nilai } });
    const query = { pendidik_id: p.id, bulan: bulanLalu() };
    await api.gagal('operatorSd', 404, 'GET', LOGBOOK, { query });
    await api.gagal('stafJs', 404, 'GET', LOGBOOK, { query });
    expect((await api.ok('pimpinan', 'GET', LOGBOOK, { query })).entri).toHaveLength(1);
  });
});
