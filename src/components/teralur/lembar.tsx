import { cn } from '@/lib/utils';

/**
 * Lembar berlapis dari logo Teralur, untuk bidang biru tua (login dan sambutan).
 * `masuk` menyusun lembarnya satu per satu; hanya dipakai di halaman login.
 */
export function LembarTeralur({ className, masuk }: { className?: string; masuk?: boolean }) {
  const lembar = cn(masuk && 'lembar-masuk');
  return (
    <svg viewBox='0 0 40 40' fill='none' aria-hidden className={className}>
      <path
        className={lembar}
        d='M13.4375 7.1875L5.9375 9.6875C3.75 10.4172 2.5 12.0312 2.5 14.5312V27.1875C2.5 29.2188 3.75 30.8328 5.9375 31.5625L22.6562 37.1359C24.6875 37.8125 25.9375 37.0312 25.9375 35V32.9688C25.9375 30.4688 25 29.0625 22.6562 28.2812L10.1562 24.1141C7.8125 23.3328 6.875 22.0312 6.875 20V15.9375C6.875 14.0625 7.8125 12.8641 9.84375 12.1875L13.4375 10.9375V7.1875Z'
        fill='#003399'
      />
      <path
        className={lembar}
        d='M16.25 9.68752V7.18752C16.25 5.93752 17.0312 4.94846 18.2812 4.53127L25.9375 1.97971C27.0312 1.61408 27.8125 2.18752 27.8125 3.28127V5.83283L16.25 9.68752Z'
        fill='#FFC93C'
      />
      <path
        className={lembar}
        d='M12.8125 12.5L29.0625 7.08284C31.0938 6.40627 32.8125 7.03127 32.8125 8.75002V10.625L16.875 15.9375C14.5312 16.7188 13.75 18.2813 13.75 20.3125V22.8125L11.25 21.9797C9.6875 21.4578 9.0625 20.625 9.0625 19.0625V16.5625C9.0625 14.375 10.3125 13.3328 12.8125 12.5Z'
        fill='#9DB1E4'
      />
      <g className={lembar}>
        <path
          d='M20.3125 17.9688L36.25 12.6563C37.0312 12.3953 37.5 12.6563 37.5 13.75V29.2188C37.5 31.5625 36.25 33.1766 34.0625 33.9063L28.125 35.886V32.8125C28.125 30.1563 27.0312 28.3328 24.5312 27.5L18.125 25.3641C16.7188 24.8953 15.9375 23.9063 15.9375 22.5V21.4063C15.9375 19.6875 17.1875 19.011 20.3125 17.9688Z'
          fill='#2F63CC'
        />
        <path d='M21 20.6L28.5 18.1' stroke='#fff' strokeWidth='.9' strokeLinecap='round' />
        <path
          d='M21 23.2L33.6 19M27.2 23.7L33.6 21.6M30.6 25.2L33.6 24.2'
          stroke='#9DB1E4'
          strokeWidth='.6'
          strokeLinecap='round'
        />
      </g>
    </svg>
  );
}
