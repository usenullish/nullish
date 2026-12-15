import type { ComponentProps } from "react";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { TableCell } from "~/ui/components/table";

export const InsuranceCell = ({
  checked,
  changed,
  className,
  ...props
}: ComponentProps<typeof TableCell> & { checked: boolean; changed: boolean }) => (
  <TableCell
    {...props}
    aria-checked={checked}
    className={cn(className, "border-l", changed && "bg-primary/10")}
  >
    {checked ? (
      <CheckIcon className="mx-auto size-4 text-primary" />
    ) : (
      <span className="mx-auto block size-1 rounded-full bg-border" />
    )}
  </TableCell>
);
