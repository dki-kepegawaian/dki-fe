'use client';

// Grafik tren 6 bulan (Figma "Plot" D02/B1): garis gradasi #FF8C90 → #6C96F0, area biru memudar,
// titik putih bergaris, titik terakhir penuh, label nilai di atas dan bulan di bawah.

import * as React from 'react';
import { Skeleton } from '@/components/teralur/ui';
import { bulanPendek } from './shared';

const H = 174;
const TOP = 26.25; // y nilai tertinggi
const SPAN = 81.25; // jarak nilai tertinggi → terendah
const BASE = 150; // dasar area
const PAD = 20;

export function TrendChart({
  data,
  loading
}: {
  data: { bulan: string; jumlah: number }[] | undefined;
  loading?: boolean;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(680);
  const id = React.useId().replace(/:/g, '');

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (loading || !data || data.length === 0) {
    return (
      <div ref={ref} className='w-full'>
        <div className='flex h-[174px] w-full items-end gap-6 px-5 pb-6'>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className='h-2.5 flex-1' />
          ))}
        </div>
      </div>
    );
  }

  const vals = data.map((d) => d.jumlah);
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const step = data.length > 1 ? (w - PAD * 2) / (data.length - 1) : 0;
  const pts = data.map((d, i) => ({
    x: PAD + i * step,
    y: max === min ? TOP + SPAN : TOP + ((max - d.jumlah) / (max - min)) * SPAN,
    ...d
  }));
  let line = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mx = (a.x + b.x) / 2;
    line += ` C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
  }
  const area = `${line} V${BASE} H${pts[0].x} Z`;

  return (
    <div ref={ref} className='w-full'>
      <svg
        width={w}
        height={H}
        viewBox={`0 0 ${w} ${H}`}
        role='img'
        aria-label={data.map((d) => `${bulanPendek(d.bulan)} ${d.jumlah}`).join(', ')}
        className='block overflow-visible'
      >
        <defs>
          <linearGradient
            id={`garis-${id}`}
            x1={PAD}
            x2={w - PAD}
            y1='0'
            y2='0'
            gradientUnits='userSpaceOnUse'
          >
            <stop stopColor='#FF8C90' />
            <stop offset='1' stopColor='#6C96F0' />
          </linearGradient>
          <linearGradient
            id={`area-${id}`}
            x1='0'
            x2='0'
            y1={TOP}
            y2={BASE}
            gradientUnits='userSpaceOnUse'
          >
            <stop stopColor='#7BA1F2' stopOpacity='0.28' />
            <stop offset='1' stopColor='#7BA1F2' stopOpacity='0' />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#area-${id})`} />
        <path
          d={line}
          fill='none'
          stroke={`url(#garis-${id})`}
          strokeWidth={3}
          strokeLinecap='round'
        />
        {pts.map((p, i) => {
          const akhir = i === pts.length - 1;
          return (
            <g key={p.bulan}>
              {akhir ? (
                <circle cx={p.x} cy={p.y} r={4.5} fill='#6C96F0' stroke='#6C96F0' strokeWidth={3} />
              ) : (
                <circle cx={p.x} cy={p.y} r={3} fill='white' stroke='#6C96F0' strokeWidth={2} />
              )}
              <text
                x={p.x}
                y={p.y - 10}
                textAnchor='middle'
                className={akhir ? 'fill-ink font-semibold' : 'fill-ink-3'}
                fontSize={12}
              >
                {p.jumlah}
              </text>
              <text
                x={p.x}
                y={170}
                textAnchor='middle'
                className={akhir ? 'fill-ink font-medium' : 'fill-ink-2'}
                fontSize={12}
              >
                {bulanPendek(p.bulan)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
