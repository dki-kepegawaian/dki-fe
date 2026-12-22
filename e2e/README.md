# E2E Teralur

Matriks test dan celah aturan: `qa/matriks-test-teralur.xlsx` di folder induk workspace. ID test sama dengan ID di matriks.

## Menjalankan

```bash
bun run e2e:stack up      # backend sekali pakai di port 18888 (butuh Docker dan repo dki-be di sebelah)
bun run e2e               # semua test; frontend di-build dan dinyalakan di port 3210
bun run e2e --grep @smoke
bun run e2e:stack reset   # kosongkan database
```

Periode Anjab tidak bisa dihapus, dan satu run penuh memakai sekitar 22 tahun ajaran. Jalankan `reset` paling lambat setiap 4 run.

Playwright memakai ulang frontend yang sudah menyala di port 3210. Hentikan dulu proses itu bila kode berubah.
Test menolak berjalan di luar localhost, karena data yang dibuatnya tidak bisa dihapus.

## Aturan

- Satu test memakai tepat satu tag: `@smoke`, `@sanity`, `@regression`, `@e2e`, `@api`, atau `@destructive`. Tag tidak dipasang di `describe`.
- Precondition disiapkan lewat `api`. Layar hanya dipakai untuk hal yang sedang diuji.
- Setiap test membuat gurunya sendiri dengan `api.guru()`. Test yang mengganti sandi, keluar, atau menonaktifkan akun memakai `api.akun()`.
- Tidak ada `waitForTimeout`. Tunggu teks, status, atau respons.
- `test.fail(true, 'C-xx: …')` berarti bug sudah terbukti di aplikasi. Test akan memberi tahu saat bug itu diperbaiki; hapus barisnya.
- `test.fixme` berarti aturannya sengaja dibiarkan atau masih menunggu keputusan; lihat lembar "Celah & Keputusan".
- Test yang hanya bermakna pada pukul 00.00–06.59 WIB melewati dirinya sendiri di luar jam itu (C-23, C-24).

## Tahap CI

| Tahap | Tag |
|---|---|
| Setiap pull request | `@smoke`, `@sanity` |
| Setelah digabung | `@api`, `@e2e` |
| Terjadwal malam | `@regression` |
| Manual | `@destructive` |
