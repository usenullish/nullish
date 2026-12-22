import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const bannerVariants = cva(
  "flex items-center justify-center gap-2 px-4 py-2 text-xs *:[svg]:size-4 *:[svg]:shrink-0",
  {
    variants: {
      variant: {
        warning: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
        destructive: "bg-destructive/10 text-destructive",
      },
    },
    defaultVariants: {
      variant: "warning",
    },
  },
);

function Banner({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof bannerVariants>) {
  return (
    <div
      data-slot="banner"
      role="status"
      className={cn(bannerVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Banner };
