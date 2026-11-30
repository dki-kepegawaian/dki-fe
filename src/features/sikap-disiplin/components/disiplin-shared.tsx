'use client';

import React, { useRef } from 'react';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { DisiplinStep, DokumenPreviewItem, KasusStatus } from '../types';

export function AksesTerbatasBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 shrink-0',
        className
      )}
    >
      <Icons.shieldLock className='w-3.5 h-3.5 text-slate-500' />
      <span>Akses terbatas</span>
    </span>
  );
}

export function KasusStatusBadge({
  status,
  compact = false
}: {
  status: KasusStatus;
  compact?: boolean;
}) {
  const padding = compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs';
  const iconSize = compact ? 'w-3 h-3' : 'w-3.5 h-3.5';

  if (status === 'Registrasi' || status === 'Pemeriksaan') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-semibold whitespace-nowrap',
          padding
        )}
      >
        <Icons.spinner className={iconSize} />
        <span>{status}</span>
      </span>
    );
  }

  if (status === 'Perlu Kelengkapan') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold whitespace-nowrap',
          padding
        )}
      >
        <Icons.alertCircle className={iconSize} />
        <span>{status}</span>
      </span>
    );
  }

  if (status === 'Menunggu Keputusan' || status === 'Tindak Lanjut') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold whitespace-nowrap',
          padding
        )}
      >
        <Icons.clock className={iconSize} />
        <span>{status}</span>
      </span>
    );
  }

  if (status === 'Selesai') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold whitespace-nowrap',
          padding
        )}
      >
        <Icons.circleCheck className={iconSize} />
        <span>{status}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold whitespace-nowrap',
        padding
      )}
    >
      <Icons.close className={iconSize} />
      <span>{status}</span>
    </span>
  );
}

interface DisiplinStepperProps {
  steps: DisiplinStep[];
  footerNote?: string;
}

export function DisiplinStepper({ steps, footerNote }: DisiplinStepperProps) {
  return (
    <div className='bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs'>
      <h3 className='text-base font-bold text-slate-900 mb-6'>Progres</h3>

      <div className='relative'>
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;

          return (
            <div key={step.id} className='relative flex items-start gap-3.5 pb-6 last:pb-0'>
              {!isLast && (
                <div
                  className={cn(
                    'absolute left-[13px] top-[28px] bottom-0 w-[2px]',
                    step.status === 'completed' ? 'bg-emerald-200' : 'bg-slate-200'
                  )}
                />
              )}

              <div className='relative z-10 shrink-0'>
                {step.status === 'completed' && (
                  <div className='w-7 h-7 rounded-full bg-[#d5f3e4] text-[#128054] flex items-center justify-center font-bold'>
                    <Icons.check className='w-4 h-4 stroke-[3]' />
                  </div>
                )}
                {step.status === 'active' && (
                  <div className='w-7 h-7 rounded-full bg-[#005060] text-white flex items-center justify-center font-bold text-xs shadow-xs'>
                    {step.id}
                  </div>
                )}
                {step.status === 'warning' && (
                  <div className='w-7 h-7 rounded-full bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center font-bold'>
                    <Icons.alertCircle className='w-4 h-4' />
                  </div>
                )}
                {step.status === 'pending' && (
                  <div className='w-7 h-7 rounded-full bg-slate-100 text-slate-400 border border-slate-200 flex items-center justify-center font-medium text-xs'>
                    {step.id}
                  </div>
                )}
              </div>

              <div className='pt-0.5'>
                <p
                  className={cn(
                    'text-sm leading-tight',
                    step.status === 'active' || step.status === 'warning'
                      ? 'font-bold text-slate-900'
                      : step.status === 'completed'
                        ? 'font-medium text-slate-800'
                        : 'font-normal text-slate-400'
                  )}
                >
                  {step.title}
                </p>
                {step.subtitle && (
                  <p
                    className={cn(
                      'text-xs mt-0.5',
                      step.status === 'pending' ? 'text-slate-400' : 'text-slate-500'
                    )}
                  >
                    {step.subtitle}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {footerNote && (
        <p className='text-xs text-slate-400 leading-relaxed pt-4 mt-4 border-t border-slate-100'>
          {footerNote}
        </p>
      )}
    </div>
  );
}

interface MobileDisiplinProgressProps {
  currentStep: number;
  totalSteps?: number;
  label: string;
  isWarning?: boolean;
}

export function MobileDisiplinProgress({
  currentStep,
  totalSteps = 5,
  label,
  isWarning = false
}: MobileDisiplinProgressProps) {
  return (
    <div className='lg:hidden bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-2.5'>
      <p className='text-xs text-slate-600'>
        Langkah {currentStep} dari {totalSteps}{' '}
        <span className='font-bold text-slate-900 ml-1'>{label}</span>
      </p>
      <div className='grid grid-cols-5 gap-1.5'>
        {Array.from({ length: totalSteps }).map((_, idx) => (
          <div
            key={idx}
            className={cn(
              'h-1.5 rounded-full',
              idx < currentStep
                ? isWarning && idx === currentStep - 1
                  ? 'bg-amber-500'
                  : 'bg-[#005060]'
                : 'bg-slate-200'
            )}
          />
        ))}
      </div>
    </div>
  );
}

interface DokumenPreviewModalProps {
  doc: DokumenPreviewItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DokumenPreviewModal({ doc, open, onOpenChange }: DokumenPreviewModalProps) {
  if (!doc) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-xl rounded-2xl p-6'>
        <DialogHeader className='pb-3 border-b border-slate-100'>
          <DialogTitle className='text-base font-bold text-slate-900 pr-6'>{doc.title}</DialogTitle>
          <DialogDescription className='text-xs text-slate-500'>
            {doc.fileName} · {doc.meta}
          </DialogDescription>
        </DialogHeader>

        <div className='bg-[#f1f5f7] rounded-xl h-64 sm:h-72 flex items-center justify-center border border-slate-200/60 p-6'>
          <div className='w-44 sm:w-52 h-full bg-white rounded-lg shadow-xs border border-slate-200/80 p-5 flex flex-col gap-2.5'>
            <div className='flex items-center justify-between'>
              <div className='h-3 w-24 bg-[#005060]/80 rounded' />
              <span className='text-[10px] font-semibold text-slate-400'>1/{doc.pages ?? 2}</span>
            </div>
            <div className='h-2 w-full bg-slate-100 rounded mt-1' />
            <div className='h-2 w-5/6 bg-slate-100 rounded' />
            <div className='h-2 w-full bg-slate-100 rounded' />
            <div className='h-2 w-4/5 bg-slate-100 rounded' />
            <div className='h-2 w-3/4 bg-slate-100 rounded' />
            <div className='mt-auto flex items-center justify-between pt-2 border-t border-slate-100'>
              <span className='text-[10px] text-slate-400 truncate max-w-[110px]'>
                {doc.fileName}
              </span>
              <div className='h-5 w-12 bg-slate-100 rounded' />
            </div>
          </div>
        </div>

        <div className='flex items-center justify-end gap-2.5 pt-2'>
          <button
            type='button'
            onClick={() => onOpenChange(false)}
            className='px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors'
          >
            Tutup
          </button>
          <button
            type='button'
            onClick={() => toast.success(`Mengunduh ${doc.fileName}...`)}
            className='inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#005060] hover:bg-[#003d4a] text-white text-xs font-semibold transition-colors shadow-xs'
          >
            <Icons.download className='w-3.5 h-3.5' />
            <span>Unduh</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface DokumenRowProps {
  title: string;
  subtitle: string;
  onPreview?: () => void;
  variant?: 'default' | 'valid';
  trailing?: React.ReactNode;
}

export function DokumenRow({
  title,
  subtitle,
  onPreview,
  variant = 'default',
  trailing
}: DokumenRowProps) {
  const isValid = variant === 'valid';

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors',
        isValid ? 'bg-[#e8f7ef] border-[#bde8d0]' : 'bg-white border-slate-200/90'
      )}
    >
      <div className='flex items-center gap-3 min-w-0'>
        <div
          className={cn(
            'w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border',
            isValid
              ? 'bg-white border-[#bde8d0] text-[#15803d]'
              : 'bg-slate-50 border-slate-200/80 text-slate-600'
          )}
        >
          <Icons.post className='w-4 h-4' />
        </div>
        <div className='min-w-0'>
          <p className='text-xs sm:text-sm font-semibold text-slate-900 truncate'>{title}</p>
          <p
            className={cn('text-xs truncate mt-0.5', isValid ? 'text-[#166534]' : 'text-slate-500')}
          >
            {subtitle}
          </p>
        </div>
      </div>

      {trailing ? (
        <div className='shrink-0'>{trailing}</div>
      ) : (
        onPreview && (
          <button
            type='button'
            onClick={onPreview}
            className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#005060] hover:bg-[#e6f4f6] transition-colors shrink-0'
          >
            <Icons.eye className='w-4 h-4' />
            <span>Lihat</span>
          </button>
        )
      )}
    </div>
  );
}

interface UploadSlotRowProps {
  title: string;
  subtitle: string;
  uploadedFileName?: string | null;
  uploadedFileMeta?: string | null;
  onSelectFile: (fileName: string, sizeLabel: string) => void;
}

export function UploadSlotRow({
  title,
  subtitle,
  uploadedFileName,
  uploadedFileMeta,
  onSelectFile
}: UploadSlotRowProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const kb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
    onSelectFile(file.name, sizeLabel);
    toast.success(`Berkas "${file.name}" dipilih`);
    e.target.value = '';
  };

  return (
    <div className='flex items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/60'>
      <input
        ref={inputRef}
        type='file'
        accept='.pdf,.jpg,.jpeg,.png'
        onChange={handleFileChange}
        className='hidden'
      />
      <div className='flex items-center gap-3 min-w-0'>
        <div className='w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 shrink-0'>
          <Icons.upload className='w-4 h-4' />
        </div>
        <div className='min-w-0'>
          <p className='text-xs sm:text-sm font-semibold text-slate-900 truncate'>{title}</p>
          <p className='text-xs text-slate-500 truncate mt-0.5'>
            {uploadedFileName
              ? `${uploadedFileName}${uploadedFileMeta ? ` · ${uploadedFileMeta}` : ''}`
              : subtitle}
          </p>
        </div>
      </div>

      <button
        type='button'
        onClick={() => inputRef.current?.click()}
        className='px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors shrink-0 shadow-2xs'
      >
        {uploadedFileName ? 'Ganti file' : 'Pilih file'}
      </button>
    </div>
  );
}

interface RadioPillGroupProps<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}

export function RadioPillGroup<T extends string>({
  options,
  value,
  onChange
}: RadioPillGroupProps<T>) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      {options.map((option) => {
        const active = value === option;
        return (
          <button
            key={option}
            type='button'
            onClick={() => onChange(option)}
            className={cn(
              'inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors',
              active
                ? 'bg-[#e6f4f6] border-[#005060]/40 text-[#005060]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            )}
          >
            <span
              className={cn(
                'w-3.5 h-3.5 rounded-full flex items-center justify-center border',
                active ? 'border-[#005060] bg-[#005060]' : 'border-slate-300 bg-white'
              )}
            >
              {active && <span className='w-1.5 h-1.5 rounded-full bg-white' />}
            </span>
            <span>{option}</span>
          </button>
        );
      })}
    </div>
  );
}
