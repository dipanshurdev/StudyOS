import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-[3px] border border-[var(--nb-border)] px-2 py-0.5 text-xs font-bold tracking-tight w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-1 aria-invalid:ring-destructive/30 aria-invalid:border-destructive transition-[transform,box-shadow,background-color] duration-150 overflow-hidden',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground border-2 border-[var(--nb-border)] [a&]:hover:-translate-y-[1px]',
        secondary:
          'bg-secondary text-secondary-foreground border-[var(--nb-border-subtle)] [a&]:hover:border-[var(--nb-border)]',
        destructive:
          'bg-destructive text-destructive-foreground border-2 border-[var(--nb-border)]',
        outline:
          'bg-card text-foreground border-[var(--nb-border)] [a&]:hover:bg-secondary',
        brand:
          'bg-[var(--nb-blue-soft)] text-primary border-[var(--nb-border)] [a&]:hover:bg-primary [a&]:hover:text-primary-foreground',
        orange:
          'bg-[var(--nb-orange)] text-[var(--nb-orange-foreground)] border-2 border-[var(--nb-border)]',
        highlight:
          'bg-[var(--nb-orange)] text-[var(--nb-orange-foreground)] border-2 border-[var(--nb-border)]',
        butter:
          'bg-[var(--nb-orange)] text-[var(--nb-orange-foreground)] border-2 border-[var(--nb-border)]',
        gold:
          'bg-[var(--nb-orange)] text-[var(--nb-orange-foreground)] border-2 border-[var(--nb-border)]',
        sage:
          'bg-[var(--nb-mint)] text-[var(--nb-mint-foreground)] border-[var(--nb-border)]',
        clay:
          'bg-[var(--nb-coral)] text-[var(--nb-coral-foreground)] border-[var(--nb-border)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'span'

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
