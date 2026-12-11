import type { ComponentProps } from "react";
import { Input } from "~/ui/components/input";
import { InputGroupInput } from "~/ui/components/input-group";

export const InputDate = ({
  onChange,
  group = false,
  ...props
}: Omit<ComponentProps<"input">, "type" | "min"> & { group?: boolean }) => {
  const Component = group ? InputGroupInput : Input;

  return (
    <Component
      type="date"
      min="1900-01-01"
      onChange={($event) => {
        if ($event.target.validity.valid) {
          onChange?.($event);
        }
      }}
      {...props}
    />
  );
};
