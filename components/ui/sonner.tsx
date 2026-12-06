'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner, ToasterProps } from 'sonner'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast !rounded-[4px] !border-2 !border-[var(--nb-border)] !bg-card !text-foreground !shadow-[4px_4px_0px_0px_var(--nb-shadow-color)] !font-sans',
          title: '!font-display !font-bold !text-sm !tracking-tight',
          description: '!text-xs !text-muted-foreground !font-medium',
          actionButton:
            '!bg-primary !text-primary-foreground !border-2 !border-[var(--nb-border)] !rounded-[4px] !font-semibold !shadow-[2px_2px_0px_0px_var(--nb-shadow-color)]',
          cancelButton:
            '!bg-secondary !text-secondary-foreground !border-2 !border-[var(--nb-border)] !rounded-[4px] !font-semibold',
          success: '!bg-card !text-foreground !border-[var(--nb-border)]',
          warning: '!bg-[var(--nb-orange)] !text-[#171717] !border-[var(--nb-border)]',
          error: '!bg-destructive !text-destructive-foreground !border-[var(--nb-border)]',
          info: '!bg-[var(--nb-blue-soft)] !text-foreground !border-[var(--nb-border)]',
        },
      }}
      style={
        {
          '--normal-bg': 'var(--card)',
          '--normal-text': 'var(--foreground)',
          '--normal-border': 'var(--nb-border)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
