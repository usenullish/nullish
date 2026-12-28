import { createContext } from "react";
import type { Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useContext } from "react";

export const AccountingSettingsContext =
  createContext<
    Option<Api["AccountingSettings"]["Client"]["GetAccountingSettingsResponse"]["data"][number]>
  >(undefined);

export const useOptionalAccountingSettings = () => useContext(AccountingSettingsContext);
