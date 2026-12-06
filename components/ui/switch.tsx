'use client'

import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'

import { cn } from '@/lib/utils'

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary shadow-nb-xs transition-colors outline-none',
        'data-[state=checked]:bg-primary',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none block size-4 rounded-[2px] border-2 border-[var(--nb-border)] bg-card transition-transform',
          'data-[state=checked]:translate-x-[21px] data-[state=unchecked]:translate-x-[2px]',
          'dark:data-[state=checked]:bg-[#171717]',
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
