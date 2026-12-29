import type { Locator } from '@playwright/test';
import { HalamanCuti } from '../pages/cuti';
import type { Api } from '../support/api';
import { ajukanCuti, formCuti, notifikasi, periksaCuti, senin, terimaSurat } from '../support/cuti';
import { hariKerja, MB, NPSN, pdf, pdfPalsu, tanggal, unik } from '../support/data';
import { guruCuti } from '../support/navigasi';
import { tglPanjang } from '../../src/lib/format';
import { expect, test } from '../support/test';

const POST_CUTI = /\/api\/cuti$/;
const guruBaru = (api: Api) => guruCuti(api, NPSN.smpn45);

test.describe('Cuti', () => {
  test('CUTI-POS-01 alur lengkap sampai disetujui', { tag: '@e2e' }, async ({ api, masuk }) => {
    test.slow();
    const guru = await guruBaru(api);
    const operator = new HalamanCuti(await masuk('operator'));
    await operator.bukaAjukan();
    await operator.pilihGuru(guru);
    await operator.isi({
      mulai: senin(),
      selesai: hariKerja(2, senin()),
      berkas: pdf('surat.pdf')
    });
    const dibuat = operator.page.waitForResponse(
      (r) => POST_CUTI.test(r.url()) && r.request().method() === 'POST'
    );
    await operator.kirim.click();
    const cuti = (await (await dibuat).json()).data;
    await expect(operator.judul('Pengajuan cuti terkirim')).toBeVisible();
    await expect(operator.page.getByText('Diajukan', { exact: true })).toBeVisible();

    const staf = new HalamanCuti(await masuk('staf'));
    await staf.bukaDetail(cuti.id, 'Periksa berkas cuti');
    await staf.nilaiBerkas('Lengkap', 'Terbaca');
    await expect(staf.toast('Berkas digital lengkap')).toBeVisible();

    // Surat fisik: buka dari detail, pengajuan ini sudah terpilih.
    await expect(staf.judul('Penerimaan surat fisik')).toBeVisible();
    await expect(staf.centang(`Pilih ${cuti.nomor}`)).toBeChecked();
    await staf.isiTanggal(staf.isian('Tanggal diterima'), tanggal(-1));
    await staf.tombol('Tandai diterima (1)').click();
    await expect(staf.toast('Surat fisik diterima')).toContainText(cuti.nomor);

    await staf.bukaDetail(cuti.id, 'Catat keputusan cuti');
    await expect(staf.page.getByText('Diproses Sudin', { exact: true }).first()).toBeVisible();
    const nomorSurat = unik('800.1.11.3/SDP');
    await staf.isiKeputusan('Disetujui', nomorSurat, tanggal(-1), pdf('surat-izin.pdf'));
    await staf.tombol('Simpan keputusan').click();
    await staf.tombol('Ya, setujui cuti').click();
    await expect(staf.toast('Cuti disetujui')).toBeVisible();

    await operator.buka(`/dashboard/cuti?search=${cuti.nomor}`, 'Status cuti sekolah');
    const baris = operator.baris(guru.nama);
    await expect(baris).toContainText('Disetujui');
    const unduh = operator.page.waitForEvent('download');
    await baris.getByText('Unduh surat izin').click();
    expect((await unduh).suggestedFilename()).toBe('surat-izin.pdf');
    await baris.getByRole('link', { name: 'Buka' }).click();
    await expect(operator.judul('Pengajuan cuti')).toBeVisible();
    await expect(operator.page.getByText('Pengajuan selesai')).toBeVisible();
    await expect(
      operator.page.getByText('Sudin menerima surat fisik dan nota dinas')
    ).toBeVisible();

    const arsip = await api.ok('staf', 'GET', '/api/arsip', { query: { pendidik_id: guru.id } });
    expect(arsip.map((a: { nomor: string }) => a.nomor)).toContain(nomorSurat);
    expect(await notifikasi(api, 'operator', cuti.nomor)).toEqual(
      expect.arrayContaining(['Berkas cuti lengkap', 'Surat fisik cuti diterima', 'Cuti disetujui'])
    );
    expect(await notifikasi(api, 'staf', cuti.nomor)).toContain('Pengajuan cuti baru');
  });

  test(
    'CUTI-POS-02 operator mengajukan cuti tahunan',
    { tag: '@smoke' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await expect(m.page.getByText('12 hari kerja')).toBeVisible();
      await m.isi({ mulai: senin(), selesai: hariKerja(1, senin()), berkas: pdf('surat.pdf') });
      await m.kirim.click();
      await expect(m.judul('Pengajuan cuti terkirim')).toBeVisible();
      await expect(m.page.getByRole('main').getByText(/^CUT-\d{4}-\d{4,}$/)).toBeVisible();
      await expect(m.page.getByText('Diajukan', { exact: true })).toBeVisible();

      // Cuti tahunan langsung mengurangi sisa; cuti sakit tidak.
      const sakit = hariKerja(10, senin());
      await ajukanCuti(api, guru.id, 'diajukan', { jenis: 'sakit', mulai: sakit, selesai: sakit });
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await m.isiTanggal(m.mulai(), hariKerja(15, senin())); // sisa mengikuti tahun cuti
      await expect(m.page.getByText('10 hari kerja')).toBeVisible();
    }
  );

  test(
    'CUTI-POS-24 status baru muncul di layar sekolah tanpa memuat ulang',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const cuti = await ajukanCuti(api, guru.id);
      const m = new HalamanCuti(await masuk('operator'));
      const muat = m.page.waitForResponse(/\/api\/notifikasi\?/);
      await m.bukaDetail(cuti.id, 'Pengajuan cuti');
      await muat;
      await expect(m.page.getByText('Sudin memeriksa berkas digital')).toBeVisible();
      await expect(m.page.getByText('Sekarang menunggu Sudin')).toBeVisible();

      await periksaCuti(api, cuti.id);
      await expect(m.page.getByText('Giliran Anda')).toBeVisible({ timeout: 12_000 });
      await expect(m.page.getByText('Sekolah mengantar surat fisik')).toBeVisible();
    }
  );

  test('CUTI-POS-03 perbaikan berkas oleh sekolah', { tag: '@e2e' }, async ({ api, masuk }) => {
    const guru = await guruBaru(api);
    const cuti = await ajukanCuti(api, guru.id);
    const catatan = unik('Halaman 2 buram');

    const staf = new HalamanCuti(await masuk('staf'));
    await staf.bukaDetail(cuti.id, 'Periksa berkas cuti');
    await staf.nilaiBerkas('Lengkap', 'Tidak terbaca', catatan);
    await expect(staf.toast('Catatan perbaikan terkirim')).toBeVisible();

    const operator = new HalamanCuti(await masuk('operator'));
    await operator.bukaDetail(cuti.id, 'Pengajuan cuti');
    await expect(operator.page.getByText('Perlu Perbaikan').first()).toBeVisible();
    await expect(operator.page.getByText(catatan).first()).toBeVisible();
    await operator.pemilihBerkas.setInputFiles(pdf('surat-ulang.pdf'));
    await operator.tombol('Kirim perbaikan').click();
    await expect(operator.toast('Perbaikan terkirim')).toBeVisible();
    await expect(operator.page.getByText('Diajukan', { exact: true }).first()).toBeVisible();

    const d = await api.ok('staf', 'GET', `/api/cuti/${cuti.id}`);
    expect(d).toMatchObject({ status: 'diajukan', berkas_lengkap: null, berkas_terbaca: null });
    await staf.page.reload();
    await expect(staf.judul('Periksa berkas cuti')).toBeVisible();
    for (const nama of ['Lengkap', 'Tidak lengkap', 'Terbaca', 'Tidak terbaca'])
      await expect(staf.page.getByRole('radio', { name: nama, exact: true })).not.toBeChecked();
    await staf.nilaiBerkas('Lengkap', 'Terbaca');
    await expect(staf.toast('Berkas digital lengkap')).toBeVisible();
  });

  test('CUTI-POS-04 cuti ditolak pejabat', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await guruBaru(api);
    const cuti = await ajukanCuti(api, guru.id, 'diproses_sudin');
    const sisa = () =>
      api.ok('operator', 'GET', '/api/cuti/sisa-tahunan', {
        query: { pendidik_id: guru.id, tahun: Number(cuti.tanggal_mulai.slice(0, 4)) }
      });
    expect((await sisa()).sisa).toBe(9);

    const m = new HalamanCuti(await masuk('staf'));
    await m.bukaDetail(cuti.id, 'Catat keputusan cuti');
    await m.isiKeputusan('Ditolak', unik('TOLAK'), tanggal(-1), pdf('penolakan.pdf'));
    await m.isian('Alasan penolakan').fill('Bertepatan dengan ujian sekolah.');
    await m.tombol('Simpan keputusan').click();
    await m.tombol('Ya, tolak cuti').click();
    await expect(m.toast('Cuti ditolak')).toBeVisible();
    await expect(m.page.getByText('Ditolak', { exact: true }).first()).toBeVisible();

    expect((await sisa()).sisa).toBe(12);
    const arsip = await api.ok('staf', 'GET', '/api/arsip', { query: { pendidik_id: guru.id } });
    expect(arsip).toEqual([]);
  });

  test(
    'CUTI-POS-05 terima surat fisik beberapa pengajuan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const cuti = [];
      for (let i = 0; i < 3; i++)
        cuti.push(await ajukanCuti(api, (await guruBaru(api)).id, 'menunggu_surat_fisik'));

      const m = new HalamanCuti(await masuk('staf'));
      await m.buka('/dashboard/cuti/surat-fisik', 'Penerimaan surat fisik');
      for (const c of cuti) await m.centang(`Pilih ${c.nomor}`).check();
      await m.isiTanggal(m.isian('Tanggal diterima'), tanggal(-1));
      await m.tombol('Tandai diterima (3)').click();
      await expect(m.toast('Surat fisik diterima')).toBeVisible();

      for (const c of cuti) {
        expect((await api.ok('staf', 'GET', `/api/cuti/${c.id}`)).status).toBe('diproses_sudin');
        expect(await notifikasi(api, 'operator', c.nomor)).toContain('Surat fisik cuti diterima');
      }
    }
  );

  test(
    'CUTI-POS-06 operator membatalkan pengajuan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const cuti = await ajukanCuti(api, guru.id);
      const alasan = unik('Salah tanggal');
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaDetail(cuti.id, 'Pengajuan cuti');
      await m.tombol('Batalkan pengajuan').click();
      const dialog = m.dialog('Batalkan pengajuan cuti ini?');
      await dialog.getByRole('button', { name: 'Ya, batalkan pengajuan' }).click();
      await expect(dialog.getByText('Alasan pembatalan wajib diisi.')).toBeVisible();
      await m.isian('Alasan pembatalan', dialog).fill(alasan);
      await dialog.getByRole('button', { name: 'Ya, batalkan pengajuan' }).click();
      await expect(m.toast('Pengajuan dibatalkan')).toBeVisible();
      await expect(m.page.getByText('Dibatalkan', { exact: true }).first()).toBeVisible();
      await expect(m.page.getByText(alasan).first()).toBeVisible();
      await expect(m.tombol('Batalkan pengajuan')).toHaveCount(0);

      // Kuota kembali dan tanggal yang sama bisa diajukan lagi.
      const sisa = await api.ok('operator', 'GET', '/api/cuti/sisa-tahunan', {
        query: { pendidik_id: guru.id, tahun: Number(cuti.tanggal_mulai.slice(0, 4)) }
      });
      expect(sisa.sisa).toBe(12);
      expect(await notifikasi(api, 'staf', cuti.nomor)).toContain(
        'Pengajuan cuti dibatalkan sekolah'
      );
      const lagi = await ajukanCuti(api, guru.id, 'diproses_sudin');
      await api.gagal('operator', 409, 'POST', `/api/cuti/${lagi.id}/batalkan`, {
        json: { alasan: 'uji' }
      });
      await api.gagal('staf', 403, 'POST', `/api/cuti/${lagi.id}/batalkan`, {
        json: { alasan: 'uji' }
      });
    }
  );

  test('CUTI-NEG-01 formulir kosong', { tag: '@regression' }, async ({ masuk }) => {
    const m = new HalamanCuti(await masuk('operator'));
    let kirim = 0;
    m.page.on('request', (r) => {
      if (POST_CUTI.test(r.url()) && r.method() === 'POST') kirim++;
    });
    await m.bukaAjukan();
    await m.kirim.click();
    for (const pesan of [
      'Pilih guru dengan NIP atau nama.',
      'Tanggal mulai wajib diisi.',
      'Tanggal selesai wajib diisi.',
      'Alasan cuti wajib diisi.',
      'Unggah surat permohonan bertanda tangan Kepala Sekolah.',
      'Centang setelah permohonan disetujui dan ditandatangani Kepala Sekolah.'
    ])
      await expect(m.page.getByText(pesan)).toBeVisible();
    expect(kirim).toBe(0);
  });

  test(
    'CUTI-NEG-02 tanggal terbalik dan rentang akhir pekan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(await guruBaru(api));
      const sabtu = hariKerja(4, senin()); // Jumat
      const s = new Date(`${sabtu}T00:00:00Z`);
      s.setUTCDate(s.getUTCDate() + 1);
      const awalPekan = s.toISOString().slice(0, 10);
      s.setUTCDate(s.getUTCDate() + 1);

      // Kalender menutup tanggal sebelum mulai, jadi tanggal mulai yang dimundurkan belakangan.
      await m.isi({ mulai: senin(), selesai: senin() });
      await m.isiTanggal(m.mulai(), hariKerja(2, senin()));
      await m.kirim.click();
      await expect(
        m.page.getByText('Tanggal selesai tidak boleh sebelum tanggal mulai.')
      ).toBeVisible();

      await m.isiTanggal(m.mulai(), awalPekan);
      await m.isiTanggal(m.selesai(), s.toISOString().slice(0, 10));
      await m.kirim.click();
      await expect(m.page.getByText('Rentang tanggal tidak mencakup hari kerja.')).toBeVisible();
    }
  );

  test('CUTI-NEG-03 tanggal bertumpuk', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await guruBaru(api);
    const t = new Date().getFullYear() + 1;
    await ajukanCuti(api, guru.id, 'diajukan', { mulai: `${t}-01-05`, selesai: `${t}-01-07` });
    const m = new HalamanCuti(await masuk('operator'));
    await m.bukaAjukan();
    await m.pilihGuru(guru);
    await m.pilih(m.jenis(), 'Cuti alasan penting');
    await m.isi({ mulai: `${t}-01-07`, selesai: `${t}-01-08`, berkas: pdf('surat.pdf') });
    await m.kirim.click();
    await expect(m.toast('Gagal mengirim pengajuan')).toContainText(
      'pendidik sudah punya pengajuan cuti pada rentang tanggal tersebut'
    );
    await expect(m.mulai()).toHaveText(`7 Januari ${t}`);
    await expect(m.alasan()).toHaveValue('Keperluan keluarga');
  });

  test('CUTI-NEG-04 berkas palsu', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await guruBaru(api);
    const m = new HalamanCuti(await masuk('operator'));
    await m.bukaAjukan();
    await m.pilihGuru(guru);
    await m.isi({ mulai: senin(), selesai: senin(), berkas: pdfPalsu('surat.pdf') });
    await m.kirim.click();
    await expect(m.toast('Gagal mengirim pengajuan')).toContainText(
      'berkas harus PDF, JPG, atau PNG'
    );
    const d = await api.ok('operator', 'GET', '/api/cuti', { query: { search: guru.nip } });
    expect(d).toEqual([]);
  });

  test(
    'CUTI-NEG-05 nota dinas kecamatan tidak ada',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const cuti = await ajukanCuti(api, (await guruBaru(api)).id, 'menunggu_surat_fisik');
      const catatan = unik('Nota dinas kecamatan belum ada');
      const staf = new HalamanCuti(await masuk('staf'));
      await staf.bukaDetail(cuti.id, 'Penerimaan surat fisik');
      await expect(staf.centang(`Pilih ${cuti.nomor}`)).toBeChecked();
      await staf.pilihan('Tidak ada').click();
      await expect(staf.tombol('Tandai diterima (1)')).toBeDisabled();
      await staf.tombol('Kembalikan ke sekolah').click();
      const dialog = staf.dialog('Kembalikan pengajuan ke sekolah?');
      await dialog.getByRole('button', { name: 'Ya, kembalikan' }).click();
      await expect(dialog.getByText('Catatan untuk sekolah wajib diisi.')).toBeVisible();
      await staf.isian('Catatan untuk sekolah', dialog).fill(catatan);
      await dialog.getByRole('button', { name: 'Ya, kembalikan' }).click();
      await expect(staf.toast('Pengajuan dikembalikan')).toContainText(cuti.nomor);

      // Berkas digital sudah lolos, jadi sekolah mengirim ulang tanpa berkas baru.
      const operator = new HalamanCuti(await masuk('operator'));
      await operator.bukaDetail(cuti.id, 'Pengajuan cuti');
      await expect(operator.page.getByText(catatan).first()).toBeVisible();
      await operator.tombol('Kirim perbaikan').click();
      await expect(operator.toast('Perbaikan terkirim')).toBeVisible();
      const d = await api.ok('staf', 'GET', `/api/cuti/${cuti.id}`);
      expect(d).toMatchObject({
        status: 'diajukan',
        berkas_permohonan: { id: expect.any(String) }
      });
      await periksaCuti(api, cuti.id);
      await terimaSurat(api, [cuti.id]);
    }
  );

  test('CUTI-NEG-06 penolakan tanpa surat izin', { tag: '@regression' }, async ({ api, masuk }) => {
    const cuti = await ajukanCuti(api, (await guruBaru(api)).id, 'diproses_sudin');
    const alasan = unik('Bertepatan dengan ujian sekolah');
    const m = new HalamanCuti(await masuk('staf'));
    await m.bukaDetail(cuti.id, 'Catat keputusan cuti');
    await m.pilihan('Ditolak').click();
    await m.tombol('Simpan keputusan').click();
    await expect(m.page.getByText('Alasan penolakan wajib diisi.')).toBeVisible();
    await m.isian('Alasan penolakan').fill(alasan);
    await m.tombol('Simpan keputusan').click();
    await m.tombol('Ya, tolak cuti').click();
    await expect(m.toast('Cuti ditolak')).toBeVisible();
    await expect(m.page.getByText(alasan).first()).toBeVisible();
    expect(await api.ok('staf', 'GET', `/api/cuti/${cuti.id}`)).toMatchObject({
      status: 'ditolak',
      nomor_surat_izin: '',
      tanggal_surat_izin: null,
      catatan_keputusan: alasan
    });

    // Persetujuan tetap wajib memuat surat izin.
    const lain = await ajukanCuti(api, (await guruBaru(api)).id, 'diproses_sudin');
    await api.gagal('staf', 400, 'POST', `/api/cuti/${lain.id}/keputusan`, {
      form: { keputusan: 'disetujui' }
    });
  });

  test('CUTI-NEG-10 hanya KKI dan PPPK Paruh Waktu', { tag: '@api' }, async ({ api }) => {
    for (const status_kepegawaian of ['PNS', 'PPPK']) {
      const guru = await api.guru(NPSN.smpn45, { status_kepegawaian });
      await api.gagal('operator', 400, 'POST', '/api/cuti', { form: formCuti(guru.id) });
    }
  });

  test('CUTI-POS-25 cuti sakit diterima tanpa nota dinas', { tag: '@api' }, async ({ api }) => {
    const id = async (jenis: string) =>
      (await ajukanCuti(api, (await guruBaru(api)).id, 'menunggu_surat_fisik', { jenis })).id;
    const [sakit, tahunan] = [await id('sakit'), await id('tahunan')];
    const terima = (cuti_ids: string[]) => ({
      json: { cuti_ids, tanggal_diterima: tanggal(-1), nota_dinas_ada: false }
    });
    await api.gagal('staf', 400, 'POST', '/api/cuti/terima-surat-fisik', terima([tahunan]));
    await api.ok('staf', 'POST', '/api/cuti/terima-surat-fisik', terima([sakit]));
    expect((await api.ok('staf', 'GET', `/api/cuti/${sakit}`)).status).toBe('diproses_sudin');
    await terimaSurat(api, [tahunan]);
  });

  // C-23: hanya terjadi 00.00–06.59 WIB; jam server tidak bisa diatur dari sini.
  test(
    'CUTI-NEG-07 surat fisik diterima hari ini sebelum pukul 07.00 WIB',
    { tag: '@api' },
    async ({ api }) => {
      test.skip(new Date().getUTCHours() < 17, 'butuh jam server 00.00–06.59 WIB');
      const c = await ajukanCuti(api, (await guruBaru(api)).id, 'menunggu_surat_fisik');
      await api.ok('staf', 'POST', '/api/cuti/terima-surat-fisik', {
        json: { cuti_ids: [c.id], tanggal_diterima: tanggal(), nota_dinas_ada: true }
      });
    }
  );

  test(
    'CUTI-NEG-08 dua staf memeriksa cuti yang sama',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const cuti = await ajukanCuti(api, (await guruBaru(api)).id);
      const satu = new HalamanCuti(await masuk('staf'));
      const dua = new HalamanCuti(await masuk('staf'));
      await satu.bukaDetail(cuti.id, 'Periksa berkas cuti');
      await dua.bukaDetail(cuti.id, 'Periksa berkas cuti');
      await satu.nilaiBerkas('Lengkap', 'Terbaca');
      await expect(satu.toast('Berkas digital lengkap')).toBeVisible();
      await dua.nilaiBerkas('Lengkap', 'Tidak terbaca', 'Buram');
      await expect(dua.toast('Gagal menyimpan')).toContainText(
        'hanya pengajuan berstatus diajukan yang bisa diperiksa'
      );
      const d = await api.ok('staf', 'GET', `/api/cuti/${cuti.id}`);
      expect(d).toMatchObject({ status: 'menunggu_surat_fisik', berkas_terbaca: true });
      // Jangan menumpuk antrean surat fisik bersama (maksimal 1.000 baris).
      await terimaSurat(api, [cuti.id]);
    }
  );

  test('CUTI-NEG-09 satu nomor gagal dalam penerimaan massal', { tag: '@api' }, async ({ api }) => {
    const cuti = [];
    for (let i = 0; i < 3; i++)
      cuti.push(await ajukanCuti(api, (await guruBaru(api)).id, 'menunggu_surat_fisik'));
    await terimaSurat(api, [cuti[2].id]);
    const pesan = await api.gagal('staf', 409, 'POST', '/api/cuti/terima-surat-fisik', {
      json: {
        cuti_ids: cuti.map((c) => c.id),
        tanggal_diterima: tanggal(-1),
        nota_dinas_ada: true
      }
    });
    expect(pesan).toContain(cuti[2].nomor);
    for (const c of cuti.slice(0, 2))
      expect((await api.ok('staf', 'GET', `/api/cuti/${c.id}`)).status).toBe(
        'menunggu_surat_fisik'
      );
    // Jangan menumpuk antrean surat fisik bersama (maksimal 1.000 baris).
    await terimaSurat(api, [cuti[0].id, cuti[1].id]);
  });

  test(
    'CUTI-NEG-10 koneksi putus saat mengirim',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await m.isi({ mulai: senin(), selesai: senin(), berkas: pdf('surat.pdf') });
      await m.page.route(POST_CUTI, (r) =>
        r.request().method() === 'POST' ? r.abort('connectionfailed') : r.continue()
      );
      await m.kirim.click();
      await expect(m.toast('Gagal mengirim pengajuan')).toBeVisible();
      await expect(m.alasan()).toHaveValue('Keperluan keluarga');
      await expect(m.mulai()).toHaveText(tglPanjang(senin()));
      await expect(m.page.getByText(/surat\.pdf/)).toBeVisible();
      await m.page.unroute(POST_CUTI);
      await m.kirim.click();
      await expect(m.judul('Pengajuan cuti terkirim')).toBeVisible();
      const d = await api.ok('operator', 'GET', '/api/cuti', { query: { search: guru.nip } });
      expect(d).toHaveLength(1);
    }
  );

  test(
    'CUTI-BND-01 sisa cuti tepat 12 dan 13 hari kerja',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(await guruBaru(api));
      await m.isi({ mulai: senin(), selesai: hariKerja(11, senin()), berkas: pdf('surat.pdf') });
      await expect(m.page.getByText('12 hari kerja', { exact: true }).first()).toBeVisible();
      await m.kirim.click();
      await expect(m.judul('Pengajuan cuti terkirim')).toBeVisible();

      await m.bukaAjukan();
      await m.pilihGuru(await guruBaru(api));
      await m.isi({ mulai: senin(), selesai: hariKerja(12, senin()), berkas: pdf('surat.pdf') });
      await m.kirim.click();
      await expect(m.page.getByText('Sisa cuti tahunan hanya 12 hari kerja.')).toBeVisible();
    }
  );

  test(
    'CUTI-BND-02 cuti tahunan melewati pergantian tahun',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const t = new Date().getFullYear() + 1;
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await m.isi({ mulai: `${t}-12-29`, selesai: `${t + 1}-01-05`, berkas: pdf('surat.pdf') });
      await m.kirim.click();
      await expect(m.toast('Gagal mengirim pengajuan')).toContainText(
        'cuti tahunan tidak boleh melewati pergantian tahun; ajukan terpisah per tahun'
      );
    }
  );

  test(
    'CUTI-BND-03 dua pengajuan bersamaan menghabiskan kuota',
    { tag: '@api' },
    async ({ api }) => {
      const guru = await guruBaru(api);
      const kedua = hariKerja(10, senin());
      const hasil = await Promise.all(
        [senin(), kedua].map((mulai) =>
          api.kirim('operator', 'POST', '/api/cuti', {
            form: formCuti(guru.id, { mulai, selesai: hariKerja(6, mulai) })
          })
        )
      );
      expect(hasil.map((r) => r.status()).toSorted()).toEqual([201, 400]);
      const sisa = await api.ok('operator', 'GET', '/api/cuti/sisa-tahunan', {
        query: { pendidik_id: guru.id, tahun: Number(kedua.slice(0, 4)) }
      });
      expect(sisa.terpakai).toBe(7);
    }
  );

  test(
    'CUTI-BND-04 berkas tepat 10 MB dan lebih satu byte',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await m.isi({ mulai: senin(), selesai: senin() });

      await m.pemilihBerkas.setInputFiles(pdf('besar.pdf', 10 * MB + 1));
      await expect(
        m.page.getByText('Ukuran melebihi 10 MB. Kompres file lalu unggah ulang.')
      ).toBeVisible();
      // Server juga menolak bila pemeriksaan di layar dilewati.
      expect(
        await api.gagal('operator', 400, 'POST', '/api/cuti', {
          form: formCuti(guru.id, { berkas: pdf('besar.pdf', 10 * MB + 1) })
        })
      ).toBe('ukuran berkas maksimal 10 MB');

      await m.tombol('Hapus berkas').click();
      await m.pemilihBerkas.setInputFiles(pdf('pas.pdf', 10 * MB));
      await m.kirim.click();
      await expect(m.judul('Pengajuan cuti terkirim')).toBeVisible();
    }
  );

  test(
    'CUTI-BND-05 alasan 1.000 karakter dan satu hari kerja',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await m.isi({
        mulai: senin(),
        selesai: senin(),
        alasan: 'a'.repeat(1000),
        berkas: pdf('surat.pdf')
      });
      await expect(m.page.getByText('1 hari kerja', { exact: true })).toBeVisible();
      await m.kirim.click();
      await expect(m.judul('Pengajuan cuti terkirim')).toBeVisible();
      const [c] = await api.ok('operator', 'GET', '/api/cuti', { query: { search: guru.nip } });
      expect(c.alasan).toHaveLength(1000);
      expect(c.hari_kerja).toBe(1);
    }
  );

  // Keputusan 22-12-2026: dibiarkan dulu.
  test.fixme(
    'CUTI-BND-06 cuti melahirkan untuk guru laki-laki',
    { tag: '@regression' },
    async () => {}
  );

  // Keputusan 22-12-2026: dibiarkan dulu.
  test.fixme(
    'CUTI-BND-07 tanggal lampau dan surat izin masa depan',
    { tag: '@regression' },
    async () => {}
  );

  test(
    'CUTI-A11Y-01 formulir bisa diisi dan dikirim dengan keyboard',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      const tab = async (tujuan: Locator) => {
        for (let i = 0; i < 60; i++) {
          if (await tujuan.evaluate((el) => el === document.activeElement)) return;
          await m.page.keyboard.press('Tab');
        }
        await expect(tujuan).toBeFocused();
      };
      await m.bukaAjukan();
      await tab(m.nip());
      await m.page.keyboard.type(guru.nama);
      await expect(m.opsi(new RegExp(guru.nama))).toBeVisible();
      await m.page.keyboard.press('ArrowDown');
      await m.page.keyboard.press('Enter');
      await expect(m.page.getByText('Data ditemukan')).toBeVisible();
      await tab(m.mulai());
      await m.isiTanggal(m.mulai(), senin());
      await tab(m.selesai());
      await m.isiTanggal(m.selesai(), senin());
      await tab(m.alasan());
      await m.page.keyboard.type('Keperluan keluarga');
      const pemilih = m.tombol(/Surat permohonan bertanda tangan Kepala Sekolah/);
      await tab(pemilih);
      const dialog = m.page.waitForEvent('filechooser');
      await m.page.keyboard.press('Enter');
      await (await dialog).setFiles(pdf('surat.pdf'));
      await tab(m.setujuKepsek);
      await m.page.keyboard.press('Space');
      await tab(m.kirim);
      await m.page.keyboard.press('Enter');
      await expect(m.judul('Pengajuan cuti terkirim')).toBeVisible();
    }
  );

  test(
    'CUTI-A11Y-01 galat formulir dibacakan pembaca layar',
    { tag: '@regression' },
    async ({ masuk }) => {
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.kirim.click();
      await expect(m.page.getByText('Pilih guru dengan NIP atau nama.')).toBeVisible();
      await expect(m.nip()).toHaveAccessibleDescription('Pilih guru dengan NIP atau nama.');
    }
  );

  test(
    'CUTI-POS-20 libur nasional tidak memotong kuota',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      // Senin–Rabu dengan 17 Agustus di tengahnya.
      await m.isi({ mulai: '2027-08-16', selesai: '2027-08-18' });
      await expect(m.page.getByText('2 hari kerja', { exact: true })).toBeVisible();
      const c = await api.ok('operator', 'POST', '/api/cuti', {
        form: formCuti(guru.id, { mulai: '2027-08-16', selesai: '2027-08-18' })
      });
      expect(c.hari_kerja).toBe(2);
    }
  );

  test(
    'CUTI-POS-21 cuti sakit tanpa surat dokter diberi penanda',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const form = formCuti(guru.id, { jenis: 'sakit' });
      const tanpa = await api.ok('operator', 'POST', '/api/cuti', { form });
      const dengan = await api.ok('operator', 'POST', '/api/cuti', {
        form: {
          ...form,
          tanggal_mulai: '2027-08-18',
          tanggal_selesai: '2027-08-19',
          surat_dokter: pdf('surat-dokter.pdf')
        }
      });
      const staf = new HalamanCuti(await masuk('staf'));
      await staf.buka(`/dashboard/cuti?jenis=sakit&sekolah=${tanpa.sekolah.id}`);
      await expect(staf.baris(tanpa.nomor)).toContainText('Tanpa surat dokter');
      await expect(staf.baris(dengan.nomor)).toBeVisible();
      await expect(staf.baris(dengan.nomor)).not.toContainText('Tanpa surat dokter');
      await staf.page.goto(`/dashboard/cuti/${tanpa.id}`);
      await expect(staf.page.getByText('Tanpa surat dokter')).toBeVisible();
      await staf.page.goto(`/dashboard/cuti/${dengan.id}`);
      await expect(staf.page.getByText(/surat-dokter\.pdf/)).toBeVisible();
    }
  );

  test(
    'CUTI-POS-22 surat dokter dilampirkan lewat formulir',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const m = new HalamanCuti(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await expect(m.pemilihBerkas).toHaveCount(1);
      await m.isi({ mulai: senin(), selesai: senin(), berkas: pdf('surat.pdf') });
      await m.pilih(m.jenis(), 'Cuti sakit');
      await m.unggah('Surat keterangan dokter (opsional)', pdf('dokter.pdf'));
      const dibuat = m.page.waitForResponse(
        (r) => r.url().endsWith('/api/cuti') && r.request().method() === 'POST'
      );
      await m.kirim.click();
      const c = (await (await dibuat).json()).data;
      const d = await api.ok('staf', 'GET', `/api/cuti/${c.id}`);
      expect(d.tanpa_surat_dokter).toBe(false);
      expect(d.surat_dokter.nama_asli).toBe('dokter.pdf');
    }
  );

  test(
    'CUTI-POS-23 filter jenis, sekolah, dan bulan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruBaru(api);
      const c = await ajukanCuti(api, guru.id, 'diajukan', {
        jenis: 'alasan_penting',
        mulai: '2027-08-18',
        selesai: '2027-08-19'
      });
      const m = new HalamanCuti(await masuk('staf'));
      await m.buka('/dashboard/cuti');
      await m.pilih(m.page.getByLabel('Saring jenis cuti'), 'Cuti alasan penting');
      await m.pilih(m.page.getByLabel('Saring sekolah'), c.sekolah.nama);
      await m.pilih(m.page.getByLabel('Saring bulan cuti'), 'Agustus 2027');
      await expect(m.baris(c.nomor)).toBeVisible();
      await m.pilih(m.page.getByLabel('Saring bulan cuti'), 'September 2027');
      await expect(m.baris(c.nomor)).toBeHidden();
      await m.pilih(m.page.getByLabel('Saring bulan cuti'), 'Agustus 2027');
      await m.pilih(m.page.getByLabel('Saring jenis cuti'), 'Cuti besar');
      await expect(m.baris(c.nomor)).toBeHidden();
      await m.tombol('Hapus filter').first().click();
      await expect(m.page.getByLabel('Saring jenis cuti')).toContainText('Jenis: semua');
      await expect(m.page).toHaveURL(/\/dashboard\/cuti$/);
    }
  );
});
