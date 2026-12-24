import { Inter } from 'next/font/google';

// Teralur hanya memakai Inter. Setiap font di sini diunduh di semua halaman, jadi tambahkan
// hanya bila tema yang aktif memakainya.
const fontInter = Inter({
  subsets: ['latin'],
  variable: '--font-inter'
});

export const fontVariables = fontInter.variable;
