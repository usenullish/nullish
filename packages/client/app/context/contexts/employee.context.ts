import { createContext } from "react";
import { assertNonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useContext } from "react";

export const NonNullishEmployeeContext =
  createContext<Option<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>>(undefined);

export const useEmployee = () => {
  const employee = useContext(NonNullishEmployeeContext);
  assertNonNullish(employee);
  return employee;
};
