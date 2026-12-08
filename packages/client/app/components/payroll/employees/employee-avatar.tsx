import { cn } from "cn";
import type { Api } from "@usenullish/nullish-schema/server";
import { Avatar, AvatarFallback } from "~/ui/components/avatar";

type Employee = Api["Employees"]["Client"]["Employee"];

export const EmployeeAvatar = ({
  employee: { firstName, lastName },
  className,
}: {
  employee: Pick<Employee, "firstName" | "lastName">;
  className?: string;
}) => (
  <Avatar className={cn("size-6", className)}>
    <AvatarFallback>{`${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()}</AvatarFallback>
  </Avatar>
);
