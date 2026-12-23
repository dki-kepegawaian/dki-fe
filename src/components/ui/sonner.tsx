'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner, ToasterProps } from 'sonner';

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className='toaster group'
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)'
        } as React.CSSProperties
      }
      position='top-right'
      // Di bawah top bar (60px) supaya tidak menutupi kotak cari.
      offset={{ top: 68 }}
      mobileOffset={{ top: 68 }}
      duration={5000}
      closeButton
      richColors={false}
      {...props}
    />
  );
};

export { Toaster };
