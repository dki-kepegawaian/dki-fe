import { deflateRawSync } from 'node:zlib';
import { expect } from '@playwright/test';
import type { Api } from './api';
import { type Berkas, NPSN, digitUnik, nipUnik, tanggal, unik } from './data';

// ---------- penulis .xlsx minimal (zip + inline string) ----------

type Sel = string | number;

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(berkas: [string, string][]): Buffer {
  const lokal: Buffer[] = [];
  const pusat: Buffer[] = [];
  let posisi = 0;
  for (const [nama, isi] of berkas) {
    const asli = Buffer.from(isi);
    const padat = deflateRawSync(asli);
    const n = Buffer.from(nama);
    const ukuran = (h: Buffer, di: number) => {
      h.writeUInt32LE(crc32(asli), di);
      h.writeUInt32LE(padat.length, di + 4);
      h.writeUInt32LE(asli.length, di + 8);
      h.writeUInt16LE(n.length, di + 12);
    };
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0);
    l.writeUInt16LE(20, 4);
    l.writeUInt16LE(8, 8);
    ukuran(l, 14);
    const p = Buffer.alloc(46);
    p.writeUInt32LE(0x02014b50, 0);
    p.writeUInt16LE(20, 4);
    p.writeUInt16LE(20, 6);
    p.writeUInt16LE(8, 10);
    ukuran(p, 16);
    p.writeUInt32LE(posisi, 42);
    lokal.push(l, n, padat);
    pusat.push(p, n);
    posisi += 30 + n.length + padat.length;
  }
  const direktori = Buffer.concat(pusat);
  const akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0);
  akhir.writeUInt16LE(berkas.length, 8);
  akhir.writeUInt16LE(berkas.length, 10);
  akhir.writeUInt32LE(direktori.length, 12);
  akhir.writeUInt32LE(posisi, 16);
  return Buffer.concat([...lokal, direktori, akhir]);
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'http://schemas.openxmlformats.org';
const kolom = (j: number) => String.fromCharCode(65 + j);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function xlsx(lembar: Record<string, Sel[][]>, nama = 'master.xlsx'): Berkas {
  const daftar = Object.entries(lembar);
  const sheet = (rows: Sel[][]) =>
    `${XML}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetData>` +
    rows
      .map(
        (r, i) =>
          `<row r="${i + 1}">` +
          r
            .map((v, j) =>
              v === ''
                ? ''
                : typeof v === 'number'
                  ? `<c r="${kolom(j)}${i + 1}"><v>${v}</v></c>`
                  : `<c r="${kolom(j)}${i + 1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`
            )
            .join('') +
          '</row>'
      )
      .join('') +
    '</sheetData></worksheet>';
  const rel = (id: number, jenis: string, target: string) =>
    `<Relationship Id="rId${id}" Type="${NS}/officeDocument/2006/relationships/${jenis}" Target="${target}"/>`;
  const rels = (isi: string) =>
    `${XML}<Relationships xmlns="${NS}/package/2006/relationships">${isi}</Relationships>`;
  const tipe = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const buffer = zip([
    [
      '[Content_Types].xml',
      `${XML}<Types xmlns="${NS}/package/2006/content-types">` +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        `<Override PartName="/xl/workbook.xml" ContentType="${tipe}.sheet.main+xml"/>` +
        daftar
          .map(
            (_, i) =>
              `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipe}.worksheet+xml"/>`
          )
          .join('') +
        '</Types>'
    ],
    ['_rels/.rels', rels(rel(1, 'officeDocument', 'xl/workbook.xml'))],
    [
      'xl/workbook.xml',
      `${XML}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>` +
        daftar
          .map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
          .join('') +
        '</sheets></workbook>'
    ],
    [
      'xl/_rels/workbook.xml.rels',
      rels(daftar.map((_, i) => rel(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)).join(''))
    ],
    ...daftar.map(([, rows], i): [string, string] => [
      `xl/worksheets/sheet${i + 1}.xml`,
      sheet(rows)
    ])
  ]);
  return { name: nama, mimeType: `${tipe}.sheet`, buffer };
}

export const KEPALA = {
  Sekolah: ['NPSN', 'Nama Sekolah', 'Jenjang', 'Kecamatan'],
  Rombel: ['NPSN', 'Tingkat', 'Jumlah Rombel', 'Jumlah Siswa'],
  Guru: [
    'NPSN',
    'NIP',
    'NIK',
    'Nama',
    'Status Kepegawaian',
    'Golongan',
    'Tanggal Lahir',
    'TMT CPNS',
    'Mapel SK',
    'Mapel Riil',
    'JP Riil'
  ]
};

export const barisGuru = (nama = unik('Guru Impor'), mapel = 'IPA'): Sel[] => [
  NPSN.smpn45,
  nipUnik(),
  digitUnik(16),
  nama,
  'PNS',
  'III/b',
  '1990-01-01',
  '2015-01-01',
  mapel,
  mapel,
  24
];

/** Berkas impor sah: SMPN 45 dengan 9 rombel kelas VII (288 siswa) dan satu guru IPA. */
export const berkasSah = (guru: Sel[][] = [barisGuru()]) =>
  xlsx({
    Sekolah: [KEPALA.Sekolah, [NPSN.smpn45, 'SMP Negeri 45 Jakarta', 'SMP', 'Kebon Jeruk']],
    Rombel: [KEPALA.Rombel, [NPSN.smpn45, 7, 9, 288]],
    Guru: [KEPALA.Guru, ...guru]
  });

// ---------- periode ----------

const HABIS = 'Tahun ajaran Anjab habis dipakai; jalankan "bun run e2e:stack reset".';

/** `atas`: di atas semua periode (tampil di layar Sudin); `bawah`: hanya dipakai lewat URL/API. */
async function tahunBebas(api: Api, letak: 'atas' | 'bawah'): Promise<number> {
  const ada = await api.ok('staf', 'GET', '/api/anjab/periode', { query: { per_page: 100 } });
  const pakai = new Set<number>(
    ada.map((p: { tahun_ajaran: string }) => Number(p.tahun_ajaran.slice(0, 4)))
  );
  if (letak === 'atas') {
    // Sisakan satu tahun di atasnya untuk periode yang dibuat lewat layar (ANJAB-POS-01).
    const y = Math.max(2029, ...pakai) + 1;
    if (y > 2098) throw new Error(HABIS);
    return y;
  }
  for (let y = 2028; y >= 2001; y--) if (!pakai.has(y)) return y;
  return tahunBebas(api, 'atas');
}

export const beban = (mapel = 'IPA', jp = 5) =>
  [7, 8, 9].map((tingkat) => ({ jenjang: 'SMP', mapel, tingkat, jp, pilihan: false }));

export const isianPeriode = (tahun: number, ubah: Record<string, unknown> = {}) => ({
  tahun_ajaran: `${tahun}/${tahun + 1}`,
  jenjang: ['SMP'],
  tanggal_buka: tanggal(),
  tanggal_tutup: tanggal(21),
  acuan_peraturan: 'Peraturan uji E2E',
  dasar_jp: 'total',
  jam_wajib: 24,
  rasio_sd: 28,
  rasio_smp: 32,
  rasio_sma: 36,
  batas_tmt_pensiun: '2027-04-01',
  beban: beban(),
  ...ubah
});

export async function buatPeriode(
  api: Api,
  ubah: Record<string, unknown> = {},
  letak: 'atas' | 'bawah' = 'bawah'
): Promise<{ id: string; tahun_ajaran: string; tanggal_tutup: string }> {
  return api.ok('staf', 'POST', '/api/anjab/periode', {
    json: isianPeriode(await tahunBebas(api, letak), ubah)
  });
}

export const imporApi = (api: Api, periodeId: string, berkas: Berkas, simpan = true) =>
  api.ok('staf', 'POST', `/api/anjab/periode/${periodeId}/impor`, {
    form: { berkas, simpan }
  });

/** ID data Anjab SMPN 45 pada satu periode. */
export async function dataSekolah(api: Api, periodeId: string): Promise<string> {
  const d = await api.ok('operator', 'GET', '/api/anjab/sekolah', {
    query: { periode_id: periodeId }
  });
  expect(d, 'data Anjab SMPN 45').toHaveLength(1);
  return d[0].id;
}

export const detail = (api: Api, id: string) => api.ok('staf', 'GET', `/api/anjab/sekolah/${id}`);

export const rombel = (jumlah: number, siswa: number) =>
  [7, 8, 9].map((tingkat) => ({
    tingkat,
    jumlah_rombel: tingkat === 7 ? jumlah : 0,
    jumlah_siswa: tingkat === 7 ? siswa : 0
  }));

export const tambahGuru = async (
  api: Api,
  id: string,
  o: { mapelRiil?: string; tanggalLahir?: string } = {}
) => {
  const guru = await api.guru(NPSN.smpn45, o.tanggalLahir ? { tanggal_lahir: o.tanggalLahir } : {});
  await api.ok('operator', 'POST', `/api/anjab/sekolah/${id}/guru`, {
    json: { pendidik_id: guru.id, mapel_sk: 'IPA', mapel_riil: o.mapelRiil ?? 'IPA', jp_riil: 24 }
  });
  return guru;
};

/** Periode yang sudah dibuka, dengan 9 rombel dan satu guru IPA di SMPN 45. */
export async function siapkan(
  api: Api,
  o: {
    periode?: Record<string, unknown>;
    letak?: 'atas' | 'bawah';
    mapelRiil?: string;
    sampai?: 'draf' | 'dikirim';
  } = {}
) {
  const periode = await buatPeriode(api, o.periode, o.letak);
  await api.ok('staf', 'POST', `/api/anjab/periode/${periode.id}/buka`);
  const id = await dataSekolah(api, periode.id);
  await api.ok('operator', 'PUT', `/api/anjab/sekolah/${id}/rombel`, {
    json: { rombel: rombel(9, 288) }
  });
  const guru = await tambahGuru(api, id, { mapelRiil: o.mapelRiil });
  if (o.sampai === 'dikirim') await api.ok('operator', 'POST', `/api/anjab/sekolah/${id}/kirim`);
  return { periode, id, guru };
}
