import { ApiSchema } from "@usenullish/nullish-schema/server";
import { FilterDate, FilterText, ListFilters } from "~/components/core/list-filters";
import { useI18n } from "~/kit/i18n/i18n.context";

const LEDGER_PARAMS = ApiSchema.AccountLedger.GetAccountLedgerQuerySchema.keyof().options;

export const AccountLedgerFilters = () => {
  const { i18n } = useI18n();

  return (
    <ListFilters keep={LEDGER_PARAMS}>
      <FilterText name="number" label={i18n.core.label.number} numeric />
      <FilterDate name="validOnFrom" label={i18n.journal.label.valid_from} />
      <FilterDate name="validOnTo" label={i18n.journal.label.valid_to} />
      <FilterText name="reference" label={i18n.core.label.reference} />
    </ListFilters>
  );
};
