import * as React from 'react'

import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'placeholder:text-muted-foreground/70 selection:bg-[var(--nb-orange)] selection:text-[#171717] flex field-sizing-content min-h-16 w-full rounded-[4px] border-2 border-[var(--nb-border)] bg-card px-3 py-2 text-base font-medium text-foreground transition-[box-shadow,border-color,background-color] duration-150 outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:shadow-nb-xs aria-invalid:ring-destructive/30 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
