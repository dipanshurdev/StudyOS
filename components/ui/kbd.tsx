import { cn } from '@/lib/utils'

function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'bg-card text-foreground border-2 border-[var(--nb-border)] shadow-[0_2px_0_0_var(--nb-shadow-color)] w-fit pointer-events-none inline-flex h-5.5 min-w-5.5 items-center justify-center gap-1 rounded-[2px] px-1.5 font-mono text-[11px] font-bold tracking-tight select-none',
        "[&_svg:not([class*='size-'])]:size-3",
        '[[data-slot=tooltip-content]_&]:bg-card [[data-slot=tooltip-content]_&]:text-foreground [[data-slot=tooltip-content]_&]:border-[var(--nb-border)]',
        className,
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn('inline-flex items-center gap-1', className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup }
