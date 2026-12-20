import { useState } from "react";
import { toLocalDateString } from "@usenullish/nullish-common";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { LoaderCircle, Save } from "lucide-react";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { FilterDate, FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
import { MoreActions } from "~/components/core/more-actions";
import { Button } from "~/ui/components/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "~/ui/components/dropdown-menu";
import {
  buildUseInsureSelectionAction,
  buildUseRemoveSelectionAction,
  type InsuranceWithRates,
} from "~/context/form/update-insurances.form";
import { InsureSelection } from "~/components/payroll/insurances/insure-selection";
import { RemoveSelection } from "~/components/payroll/insurances/remove-selection";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];

export const InsurancesToolbar = ({
  validOn,
  insurances,
  selectedSummaries,
  changes,
  pending,
  onSave,
  onDiscard,
  onClearSelection,
  onSelectionUpdated,
}: {
  validOn: Date;
  insurances: InsuranceWithRates[];
  selectedSummaries: InsuranceSummary[];
  changes: number;
  pending: boolean;
  onSave: () => Promise<void>;
  onDiscard: () => void;
  onClearSelection: () => void;
  onSelectionUpdated: (insuranceKey: string) => Promise<void>;
}) => {
  const { i18n } = useI18n();
  const [insureOpen, setInsureOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const insureAction = buildUseInsureSelectionAction({ insurances, summaries: selectedSummaries });

  const removeAction = buildUseRemoveSelectionAction({ insurances, summaries: selectedSummaries });

  const contributionOptions = Object.values(OrganizationContribution).map((value) => ({
    value,
    label: replacePlaceholders(i18n.insurances.label.without, {
      "{name}": i18n.lexicon.payroll.contributions[value],
    }),
  }));

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterText name="search" label={i18n.core.label.search} />
        <FilterSelect
          name="notInsuredIn"
          label={i18n.insurances.label.employees}
          options={contributionOptions}
        />
        <FilterDate
          name="validOn"
          label={i18n.core.label.valid_on}
          defaultValue={toLocalDateString(validOn)}
        />
      </ListFilters>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={changes === 0 || pending}
          onClick={() => void onSave()}
          {...testId(testIds.insurances.save)}
        >
          {pending ? <LoaderCircle className="animate-spin" /> : <Save />}
          {pending ? i18n.core.state.saving : i18n.core.action.save}
        </Button>

        <Button
          variant="outline"
          disabled={changes === 0 || pending}
          onClick={onDiscard}
          {...testId(testIds.insurances.discard)}
        >
          {i18n.insurances.action.discard}
        </Button>

        <MoreActions testId={testIds.insurances.moreActions}>
          <DropdownMenuItem
            onClick={() => setInsureOpen(true)}
            {...testId(testIds.insurances.insure)}
          >
            {i18n.insurances.action.insure_in}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setRemoveOpen(true)}
            {...testId(testIds.insurances.remove)}
          >
            {i18n.insurances.action.remove_from}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={onClearSelection}
            {...testId(testIds.insurances.clearSelection)}
          >
            {i18n.insurances.action.clear_selection}
          </DropdownMenuItem>
        </MoreActions>

        <InsureSelection
          empty={selectedSummaries.length === 0}
          open={insureOpen}
          onOpenChange={setInsureOpen}
          insurances={insurances}
          action={insureAction}
          onReady={onSelectionUpdated}
        />

        <RemoveSelection
          empty={selectedSummaries.length === 0}
          open={removeOpen}
          onOpenChange={setRemoveOpen}
          insurances={insurances}
          action={removeAction}
          onReady={onSelectionUpdated}
        />
      </div>
    </div>
  );
};
