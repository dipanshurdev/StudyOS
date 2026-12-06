import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold tracking-tight rounded-[4px] border-2 border-[var(--nb-border)] transition-[transform,box-shadow,background-color,color,border-color] duration-150 disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-destructive/30 aria-invalid:border-destructive cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-nb-xs hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        accent:
          "bg-[var(--nb-orange)] text-[var(--nb-orange-foreground)] shadow-nb-xs hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        butter:
          "bg-[var(--nb-orange)] text-[var(--nb-orange-foreground)] shadow-nb-xs hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        pill:
          "bg-primary text-primary-foreground px-5 shadow-nb-xs hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        destructive:
          "bg-destructive text-destructive-foreground shadow-nb-xs hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        outline:
          "bg-card text-foreground shadow-nb-xs hover:bg-secondary hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        secondary:
          "bg-secondary text-secondary-foreground shadow-nb-xs hover:bg-accent hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        ghost:
          "border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground hover:border-[var(--nb-border)] active:translate-x-[1px] active:translate-y-[1px]",
        link: "border-transparent bg-transparent text-primary underline-offset-4 hover:underline active:translate-0",
        stone:
          "bg-foreground text-background shadow-nb-xs hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3.5",
        sm: "h-8 gap-1.5 px-3 text-xs has-[>svg]:px-2.5",
        lg: "h-11 px-6 text-base has-[>svg]:px-5",
        icon: "size-9 rounded-[4px]",
        "icon-sm": "size-8 rounded-[4px]",
        "icon-lg": "size-10 rounded-[4px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
