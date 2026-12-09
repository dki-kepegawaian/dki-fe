import { Lu } from '@/components/icons';
import { cn } from '@/lib/utils';
import { type Modul, type StatusTone, statusDef } from '@/lib/status';

// Teralur / StatusBadge (Figma 486:13274): ikon 14 + teks 12 medium, rounded 6, pl-8 pr-10 py-4.
const TONE: Record<StatusTone, { cls: string; Icon: typeof Lu.Clock3 }> = {
  diproses: { cls: 'bg-st-diproses-bg text-st-diproses-fg', Icon: Lu.LoaderCircle },
  tindakan: { cls: 'bg-st-tindakan-bg text-st-tindakan-fg', Icon: Lu.CircleAlert },
  menunggu: { cls: 'bg-st-menunggu-bg text-st-menunggu-fg', Icon: Lu.Clock3 },
  eksternal: { cls: 'bg-st-diproses-bg text-st-diproses-fg', Icon: Lu.Send },
  selesai: { cls: 'bg-st-selesai-bg text-st-selesai-fg', Icon: Lu.CircleCheck },
  ditolak: { cls: 'bg-st-ditolak-bg text-st-ditolak-fg', Icon: Lu.X },
  draf: { cls: 'bg-st-draf-bg text-st-draf-fg', Icon: Lu.FileText }
};

export function Badge({
  tone,
  children,
  className
}: {
  tone: StatusTone;
  children: React.ReactNode;
  className?: string;
}) {
  const { cls, Icon } = TONE[tone];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-[6px] py-1 pr-2.5 pl-2 text-xs leading-[18px] font-medium whitespace-nowrap',
        cls,
        className
      )}
    >
      <Icon className='size-3.5 shrink-0' strokeWidth={2} />
      {children}
    </span>
  );
}

/** Badge dari nilai status backend, label persis Kamus Status. */
export function StatusBadge({
  modul,
  status,
  className
}: {
  modul: Modul | string;
  status: string;
  className?: string;
}) {
  const def = statusDef(modul, status);
  return (
    <Badge tone={def.tone} className={className}>
      {def.label}
    </Badge>
  );
}
