'use client';

// Pratinjau berkas di dalam halaman. Chrome Android tidak bisa menampilkan PDF di iframe dan Safari iOS
// hanya menampilkan halaman pertama, jadi di perangkat sentuh halaman PDF digambar sendiri dengan pdf.js.

import type { PDFDocumentProxy } from 'pdfjs-dist';
import * as React from 'react';
import { Lu } from '@/components/icons';

const ZOOM = [1, 1.5, 2, 3];
/** Batas piksel satu kanvas (Safari iOS menolak di atas ±16,7 juta). */
const MAKS_PIKSEL = 16_000_000;

const tanpaLangganan = () => () => {};
const perluKanvas = () =>
  !navigator.pdfViewerEnabled || window.matchMedia('(pointer: coarse)').matches;

/** `src` adalah URL objek (blob:) PDF atau gambar. Mengisi penuh wadahnya. */
export function PratinjauPdf({ src, title }: { src: string; title: string }) {
  const kanvas = React.useSyncExternalStore(tanpaLangganan, perluKanvas, () => false);
  return kanvas ? (
    <PdfKanvas key={src} src={src} title={title} />
  ) : (
    <iframe src={src} title={title} className='size-full border-0' />
  );
}

function PdfKanvas({ src, title }: { src: string; title: string }) {
  const [doc, setDoc] = React.useState<PDFDocumentProxy | null>(null);
  const [gambar, setGambar] = React.useState(false);
  const [gagal, setGagal] = React.useState(false);
  const [zoom, setZoom] = React.useState(0);
  const [lebar, setLebar] = React.useState(0);
  const wadah = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let batal = false;
    let tutup: (() => void) | undefined;
    (async () => {
      const berkas = await (await fetch(src)).blob();
      if (berkas.type.startsWith('image/')) {
        if (!batal) setGambar(true);
        return;
      }
      const [{ bukaPdf }, data] = await Promise.all([import('@/lib/pdf'), berkas.arrayBuffer()]);
      if (batal) return;
      const tugas = bukaPdf(data);
      tutup = () => void tugas.destroy();
      const d = await tugas.promise;
      if (!batal) setDoc(d);
    })().catch(() => !batal && setGagal(true));
    return () => {
      batal = true;
      tutup?.();
    };
  }, [src]);

  React.useEffect(() => {
    const el = wadah.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLebar(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tombol =
    'text-ink-2 flex size-10 cursor-pointer items-center justify-center disabled:cursor-default disabled:opacity-40';

  return (
    <div className='relative size-full' role='group' aria-label={title}>
      <div ref={wadah} className='size-full overflow-auto'>
        {gagal ? (
          <p className='text-ink-2 flex h-full items-center justify-center px-6 text-center text-[13px]'>
            Pratinjau tidak bisa ditampilkan. Unduh berkas untuk membukanya.
          </p>
        ) : gambar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={title}
            className='block max-w-none'
            style={{ width: lebar * ZOOM[zoom] }}
          />
        ) : doc && lebar > 0 ? (
          <div className='flex w-max flex-col gap-2'>
            {Array.from({ length: doc.numPages }, (_, i) => (
              <Halaman
                key={i}
                doc={doc}
                no={i + 1}
                lebar={Math.floor(lebar * ZOOM[zoom])}
                wadah={wadah}
              />
            ))}
          </div>
        ) : (
          <div className='flex h-full items-center justify-center'>
            <Lu.LoaderCircle className='text-ink-3 size-6 animate-spin' />
          </div>
        )}
      </div>
      {(doc || gambar) && !gagal && (
        <div className='bg-surface border-line absolute right-3 bottom-3 flex items-center rounded-[10px] border shadow-sm'>
          <button
            type='button'
            aria-label='Perkecil'
            disabled={zoom === 0}
            onClick={() => setZoom((z) => z - 1)}
            className={tombol}
          >
            <Lu.Minus className='size-4' />
          </button>
          <span className='text-ink-2 min-w-10 text-center text-xs tabular-nums'>
            {ZOOM[zoom] * 100}%
          </span>
          <button
            type='button'
            aria-label='Perbesar'
            disabled={zoom === ZOOM.length - 1}
            onClick={() => setZoom((z) => z + 1)}
            className={tombol}
          >
            <Lu.Plus className='size-4' />
          </button>
        </div>
      )}
    </div>
  );
}

/** Satu halaman; digambar saat mendekati layar dan dilepas saat menjauh supaya hemat memori. */
function Halaman({
  doc,
  no,
  lebar,
  wadah
}: {
  doc: PDFDocumentProxy;
  no: number;
  lebar: number;
  wadah: React.RefObject<HTMLDivElement | null>;
}) {
  const bingkai = React.useRef<HTMLDivElement>(null);
  const kanvas = React.useRef<HTMLCanvasElement>(null);
  const [dekat, setDekat] = React.useState(false);
  const [rasio, setRasio] = React.useState(Math.SQRT2); // A4 tegak sampai ukuran aslinya diketahui
  const [gagal, setGagal] = React.useState(false);

  React.useEffect(() => {
    const io = new IntersectionObserver(([e]) => setDekat(e.isIntersecting), {
      root: wadah.current,
      rootMargin: '400px 0px'
    });
    io.observe(bingkai.current!);
    return () => io.disconnect();
  }, [wadah]);

  React.useEffect(() => {
    const el = kanvas.current;
    if (!dekat || !el) return;
    let batal = false;
    let hentikan: (() => void) | undefined;
    (async () => {
      const hal = await doc.getPage(no);
      if (batal) return;
      const asli = hal.getViewport({ scale: 1 });
      const r = asli.height / asli.width;
      setRasio(r);
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(MAKS_PIKSEL / (lebar * lebar * r))
      );
      const viewport = hal.getViewport({ scale: (lebar * dpr) / asli.width });
      el.width = Math.floor(viewport.width);
      el.height = Math.floor(viewport.height);
      const gambar = hal.render({ canvas: el, viewport });
      hentikan = () => gambar.cancel();
      await gambar.promise;
      if (!batal) setGagal(false);
    })().catch(() => !batal && setGagal(true));
    return () => {
      batal = true;
      hentikan?.();
      el.width = 0;
      el.height = 0;
    };
  }, [doc, no, lebar, dekat]);

  return (
    <div
      ref={bingkai}
      className='relative bg-white'
      style={{ width: lebar, height: Math.round(lebar * rasio) }}
    >
      <canvas ref={kanvas} role='img' aria-label={`Halaman ${no}`} className='block size-full' />
      {gagal && (
        <p className='text-ink-2 absolute inset-0 flex items-center justify-center px-6 text-center text-[13px]'>
          Halaman {no} tidak bisa ditampilkan. Unduh berkas untuk membukanya.
        </p>
      )}
    </div>
  );
}
