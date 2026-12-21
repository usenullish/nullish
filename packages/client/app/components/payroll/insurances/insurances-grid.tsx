import { cn } from "cn";
import { useNavigate, useRevalidator } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { Pagination } from "~/components/core/pagination";
import { Checkbox } from "~/ui/components/checkbox";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import { insurancesWithRatesFromRates } from "~/components/payroll/insurances/_insurances";
import { useInsuranceEdits } from "~/components/payroll/insurances/_insurance-edits.hooks";
import { useInsurancePensionPath } from "~/components/payroll/insurances/_insurance-pension-path.hooks";
import { InsuranceCell } from "~/components/payroll/insurances/insurance-cell";
import { InsurancesToolbar } from "~/components/payroll/insurances/insurances-toolbar";
import { PensionCell } from "~/components/payroll/insurances/pension-cell";
import { useRowSelection } from "~/ui/hooks/use-row-selection";
import { GRID_SELECT_COL, type GridCell, useGridNavigation } from "~/ui/hooks/use-grid-navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];
type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];

const FIRST_INSURANCE_COL = 1;

const formatRate = (rate: number): string => `${rate}%`;

export const InsurancesGrid = ({
  summaries,
  rates,
  validOn,
}: {
  summaries: InsuranceSummary[];
  rates: ContributionRateSummary[];
  validOn: Date;
}) => {
  const { i18n } = useI18n();
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const insuranceLabel = useInsuranceLabel();
  const pensionPath = useInsurancePensionPath();

  const rows = summaries;

  const insurances = insurancesWithRatesFromRates({ rates, validOn });

  const PENSION_COL = FIRST_INSURANCE_COL + insurances.length;

  const edits = useInsuranceEdits({ summaries, insurances });

  const selection = useRowSelection({ rows, rowId: ({ employment: { id } }) => id });

  const onActivate = ({ row, col }: GridCell) => {
    const summary = rows[row];
    if (summary === undefined) {
      return;
    }

    if (col === PENSION_COL) {
      void navigate(pensionPath(summary));
      return;
    }

    const insurance = insurances[col - FIRST_INSURANCE_COL];
    if (insurance !== undefined) {
      edits.toggle({ employmentId: summary.employment.id, insuranceKey: insurance.key });
    }
  };

  const { onKeyDown, cellProps, focusProps } = useGridNavigation({
    id: "insurances",
    rowCount: rows.length,
    lastCol: PENSION_COL,
    initial: { row: 0, col: FIRST_INSURANCE_COL },
    selection,
    onActivate,
  });

  const onSelectionUpdated = async (insuranceKey: string) => {
    edits.forget({
      employmentIds: selection.selectedRows.map(({ employment: { id } }) => id),
      insuranceKey,
    });
    await revalidate();
  };

  return (
    <div className="flex flex-col gap-4">
      <InsurancesToolbar
        validOn={validOn}
        insurances={insurances}
        selectedSummaries={selection.selectedRows}
        changes={edits.changes}
        pending={edits.pending}
        onSave={edits.save}
        onDiscard={edits.discard}
        onClearSelection={selection.clear}
        onSelectionUpdated={onSelectionUpdated}
      />

      <div role="grid" aria-rowcount={rows.length + 1} tabIndex={-1} onKeyDown={onKeyDown}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-20 min-w-8 bg-background">
                <Checkbox
                  checked={selection.allSelected}
                  indeterminate={selection.size > 0 && !selection.allSelected}
                  tabIndex={-1}
                  onCheckedChange={(checked) =>
                    checked ? selection.selectAll() : selection.clear()
                  }
                  {...testId(testIds.insurances.selectAll)}
                />
              </TableHead>
              <TableHead className="sticky left-10 z-20 min-w-44 bg-background">
                {i18n.insurances.label.employee}
              </TableHead>
              <TableHead className="w-full" />
              {insurances.map((insurance) => (
                <TableHead
                  key={insurance.key}
                  className="h-auto min-w-32 border-l py-2 text-center whitespace-normal"
                >
                  <div>{insuranceLabel(insurance)}</div>
                  <div className="font-normal text-muted-foreground">
                    {insurance.rates.map(({ rate }) => formatRate(rate)).join(" / ")}
                  </div>
                </TableHead>
              ))}
              <TableHead className="h-auto min-w-40 border-l py-2 text-center">
                {i18n.insurances.text.pension_short}
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {rows.map((summary, row) => {
              const { employment, employee } = summary;
              const isSelected = selection.isSelected(summary);
              const selectCell = cellProps({ row, col: GRID_SELECT_COL });

              return (
                <TableRow
                  key={employment.id}
                  data-state={isSelected ? "selected" : undefined}
                  {...testId(testIds.insurances.employee)}
                >
                  <TableCell
                    {...selectCell}
                    aria-selected={isSelected}
                    className={cn(
                      selectCell.className,
                      "sticky left-0 z-10 w-10 bg-background",
                      isSelected && "bg-muted",
                    )}
                    {...testId(testIds.insurances.select)}
                  >
                    <Checkbox checked={isSelected} tabIndex={-1} className="pointer-events-none" />
                  </TableCell>
                  <TableCell
                    className={cn("sticky left-10 z-10 bg-background", isSelected && "bg-muted")}
                  >
                    <div className="flex items-center gap-2">
                      <EmployeeAvatar employee={employee} />
                      <span className="font-medium">
                        {employee.lastName} {employee.firstName}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="w-full" />

                  {insurances.map((insurance, index) => {
                    const insured = { employmentId: employment.id, insuranceKey: insurance.key };

                    return (
                      <InsuranceCell
                        key={insurance.key}
                        {...cellProps({ row, col: FIRST_INSURANCE_COL + index })}
                        checked={edits.isChecked(insured)}
                        changed={edits.isChanged(insured)}
                        {...testId(`${testIds.insurances.insurance}-${insurance.key}`)}
                      />
                    );
                  })}

                  <PensionCell summary={summary} focus={focusProps({ row, col: PENSION_COL })} />
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Pagination count={rows.length} />
    </div>
  );
};
