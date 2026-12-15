import { startTransition, useState, type KeyboardEvent } from "react";
import { cn } from "cn";
import { Link, useNavigate, useRevalidator } from "react-router";
import { isArrayAtLeastOne, isNullish, toLocalDateString } from "@usenullish/nullish-common";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import { InsuranceAction } from "@usenullish/nullish-schema/services";
import type { Api } from "@usenullish/nullish-schema/server";
import { useCurrencies } from "~/context/contexts/currencies.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { FilterDate, FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
import { Pagination } from "~/components/core/pagination";
import { CheckIcon, ChevronDown, LoaderCircle, Pencil, Plus, Save } from "lucide-react";
import { Button } from "~/ui/components/button";
import { Checkbox } from "~/ui/components/checkbox";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import { InsurancesService } from "~/lib/services/insurances+update.services";
import {
  buildUseInsureSelectionAction,
  buildUseRemoveSelectionAction,
  type InsuranceWithRates,
  isSameInsurance,
} from "~/context/form/update-insurances.form";
import { useNotify } from "~/kit/notifications/notify.hook";
import { InsureSelection } from "~/components/payroll/insurances/insure-selection";
import { INSURANCE_PARAM, PENSION_INSURANCE } from "~/context/form/new-insurance.form";
import { insurancesWithRatesFromRates } from "~/components/payroll/insurances/_insurances";
import { RemoveSelection } from "~/components/payroll/insurances/remove-selection";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];
type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];
type UpdateInsurancesBody = Api["InsurancesUpdate"]["Client"]["UpdateInsurancesBody"];
type IndividualContributionAmount =
  Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];

type CellPosition = { row: number; col: number };

const SELECT_COL = 0;
const FIRST_INSURANCE_COL = 1;

const cellId = ({ row, col }: CellPosition): string => `insurances-cell-${row}-${col}`;

const insuredKey = ({
  employmentId,
  insuranceKey,
}: {
  employmentId: string;
  insuranceKey: string;
}) => `${employmentId}|${insuranceKey}`;

const employmentContributionIdsFromSummaries = ({
  summaries,
  insurances,
}: {
  summaries: InsuranceSummary[];
  insurances: InsuranceWithRates[];
}): Map<string, InsuranceSummary["contributions"][number]["id"]> =>
  new Map(
    summaries.flatMap(({ employment, contributions }) =>
      insurances.flatMap((insurance) =>
        contributions
          .filter((contribution) => isSameInsurance({ contribution, insurance }))
          .map(
            ({ id }) =>
              [
                insuredKey({ employmentId: employment.id, insuranceKey: insurance.key }),
                id,
              ] as const,
          ),
      ),
    ),
  );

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
  const { notifyError } = useNotify();
  const { revalidate } = useRevalidator();
  const currencies = useCurrencies();
  const formatAmount = useFormatAmount();
  const insuranceLabel = useInsuranceLabel();

  const insurances = insurancesWithRatesFromRates({ rates, validOn });

  const saved = employmentContributionIdsFromSummaries({ summaries, insurances });
  const [edits, setEdits] = useState(() => new Map<string, boolean>());
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState(() => new Set<string>());
  const [active, setActive] = useState<CellPosition>({ row: 0, col: FIRST_INSURANCE_COL });
  const [anchorRow, setAnchorRow] = useState(0);
  const organization = useOrganization();
  const navigate = useNavigate();

  const pensionPath = ({ employee, amounts }: InsuranceSummary) => {
    const [amount, ...others] = amounts;

    return PayrollPath.create({ organizationId: organization.id }).toEmployee({
      employeeId: employee.id,
      path: isNullish(amount)
        ? `/insurances/new?${INSURANCE_PARAM}=${PENSION_INSURANCE}`
        : others.length === 0
          ? `/insurances/${amount.id}/edit`
          : "/insurances",
    });
  };

  const formatAmountPerPeriod = ({
    amount,
    currency: code,
    periodicity,
  }: IndividualContributionAmount) => {
    const currency = currencies?.find((currency) => currency.code === code);

    if (isNullish(currency)) {
      return null;
    }

    return replacePlaceholders(i18n.insurances.per_periodicity[periodicity], {
      "{amount}": formatAmount({ currency, amount }) ?? "",
    });
  };
  const [insureOpen, setInsureOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const rows = summaries;

  const PENSION_COL = FIRST_INSURANCE_COL + insurances.length;
  const LAST_COL = PENSION_COL;

  const lastRow = rows.length - 1;

  const focusCell = (position: CellPosition) => {
    setActive(position);
    document.getElementById(cellId(position))?.focus();
  };

  const toggleInsured = ({
    employmentId,
    insuranceKey,
  }: {
    employmentId: string;
    insuranceKey: string;
  }) =>
    setEdits((current) => {
      const key = insuredKey({ employmentId, insuranceKey });
      return new Map(current).set(key, !(current.get(key) ?? saved.has(key)));
    });

  const toggleSelected = (employmentId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(employmentId)) {
        next.delete(employmentId);
      } else {
        next.add(employmentId);
      }
      return next;
    });

  const selectRange = ({ from, to }: { from: number; to: number }) => {
    const [start, end] = from <= to ? [from, to] : [to, from];
    setSelected(new Set(rows.slice(start, end + 1).map(({ employment: { id } }) => id)));
  };

  const forgetSelectionEdits = (insuranceKey: string) =>
    setEdits((current) => {
      const next = new Map(current);
      for (const employmentId of selected) {
        next.delete(insuredKey({ employmentId, insuranceKey }));
      }
      return next;
    });

  const activate = ({ row, col }: CellPosition) => {
    const summary = rows[row];
    if (summary === undefined) {
      return;
    }

    if (col === SELECT_COL) {
      toggleSelected(summary.employment.id);
      setAnchorRow(row);
      return;
    }

    if (col === PENSION_COL) {
      void navigate(pensionPath(summary));
      return;
    }

    const insurance = insurances[col - FIRST_INSURANCE_COL];
    if (insurance !== undefined) {
      toggleInsured({ employmentId: summary.employment.id, insuranceKey: insurance.key });
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { row, col } = active;

    const move = (position: CellPosition) => {
      event.preventDefault();
      focusCell(position);
    };

    switch (event.key) {
      case "ArrowRight":
        return move({ row, col: Math.min(col + 1, LAST_COL) });
      case "ArrowLeft":
        return move({ row, col: Math.max(col - 1, SELECT_COL) });
      case "ArrowDown":
      case "ArrowUp": {
        const nextRow =
          event.key === "ArrowDown" ? Math.min(row + 1, lastRow) : Math.max(row - 1, 0);
        if (event.shiftKey) {
          selectRange({ from: anchorRow, to: nextRow });
        } else {
          setAnchorRow(nextRow);
        }
        return move({ row: nextRow, col });
      }
      case "Home":
        return move({ row: event.ctrlKey || event.metaKey ? 0 : row, col: SELECT_COL });
      case "End":
        return move({ row: event.ctrlKey || event.metaKey ? lastRow : row, col: LAST_COL });
      case "Tab": {
        const next = event.shiftKey
          ? col > SELECT_COL
            ? { row, col: col - 1 }
            : row > 0
              ? { row: row - 1, col: LAST_COL }
              : undefined
          : col < LAST_COL
            ? { row, col: col + 1 }
            : row < lastRow
              ? { row: row + 1, col: SELECT_COL }
              : undefined;
        if (next !== undefined) {
          move(next);
        }
        return;
      }
      case " ":
      case "Enter":
        event.preventDefault();
        return activate({ row, col });
      case "Escape":
        event.preventDefault();
        return setSelected(new Set());
      case "a":
        if (event.metaKey || event.ctrlKey) {
          event.preventDefault();
          setSelected(new Set(rows.map(({ employment: { id } }) => id)));
        }
        return;
    }
  };

  const cellProps = (position: CellPosition) => ({
    id: cellId(position),
    tabIndex: active.row === position.row && active.col === position.col ? 0 : -1,
    onFocus: () => setActive(position),
    onClick: (event: React.MouseEvent) => {
      if (event.shiftKey && position.col === SELECT_COL) {
        selectRange({ from: anchorRow, to: position.row });
        focusCell(position);
        return;
      }
      focusCell(position);
      activate(position);
    },
    role: "gridcell",
    "data-active": active.row === position.row && active.col === position.col,
    className:
      "cursor-pointer text-center outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
  });

  const toInsure = [...edits]
    .filter(([key, checked]) => checked && !saved.has(key))
    .map(([key]) => key);
  const toRemove = [...saved.entries()].filter(([key]) => edits.get(key) === false);

  const changes = toInsure.length + toRemove.length;

  const save = async () => {
    const values: UpdateInsurancesBody["insurances"] = [
      ...rows.flatMap(({ employment }) =>
        insurances
          .filter(({ key }) =>
            toInsure.includes(insuredKey({ employmentId: employment.id, insuranceKey: key })),
          )
          .map(({ rateId }) => ({
            action: InsuranceAction.INSURE as const,
            employmentId: employment.id,
            organizationContributionRateId: rateId,
          })),
      ),
      ...toRemove.map(([, employmentContributionId]) => ({
        action: InsuranceAction.REMOVE as const,
        employmentContributionId,
      })),
    ];

    startTransition(() => setPending(true));

    if (await update(values)) {
      await revalidate();
    }

    startTransition(() => setPending(false));
  };

  const update = async (insurances: UpdateInsurancesBody["insurances"]): Promise<boolean> => {
    if (!isArrayAtLeastOne(insurances)) {
      return true;
    }

    const result = await InsurancesService.create().update({ values: { insurances } });

    if (result.status === "error") {
      notifyError({ msg: i18n.insurances.toast.save_error, detail: result.err });
      return false;
    }

    return true;
  };

  const selectedSummaries = rows.filter(({ employment }) => selected.has(employment.id));

  const insureAction = buildUseInsureSelectionAction({ insurances, summaries: selectedSummaries });

  const removeAction = buildUseRemoveSelectionAction({ insurances, summaries: selectedSummaries });

  const onSelectionUpdated = async (insuranceKey: string) => {
    forgetSelectionEdits(insuranceKey);
    await revalidate();
  };

  const discard = () => {
    setEdits(new Map());
  };

  const contributionOptions = Object.values(OrganizationContribution).map((value) => ({
    value,
    label: replacePlaceholders(i18n.insurances.label.without, {
      "{name}": i18n.contributions.organization_contribution[value],
    }),
  }));

  const allSelected = rows.length > 0 && rows.every(({ employment: { id } }) => selected.has(id));

  return (
    <div className="flex flex-col gap-4">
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
            fallback={toLocalDateString(validOn)}
          />
        </ListFilters>

        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={changes === 0 || pending} onClick={() => void save()}>
            {pending ? <LoaderCircle className="animate-spin" /> : <Save />}
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>

          <Button variant="outline" disabled={changes === 0 || pending} onClick={discard}>
            {i18n.insurances.action.discard}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              {i18n.insurances.action.actions}
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44">
              <DropdownMenuItem onClick={() => setInsureOpen(true)}>
                {i18n.insurances.action.insure_in}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRemoveOpen(true)}>
                {i18n.insurances.action.remove_from}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setSelected(new Set())}>
                {i18n.insurances.action.clear_selection}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <InsureSelection
            empty={selected.size === 0}
            open={insureOpen}
            onOpenChange={setInsureOpen}
            insurances={insurances}
            action={insureAction}
            onReady={onSelectionUpdated}
          />

          <RemoveSelection
            empty={selected.size === 0}
            open={removeOpen}
            onOpenChange={setRemoveOpen}
            insurances={insurances}
            action={removeAction}
            onReady={onSelectionUpdated}
          />
        </div>
      </div>

      <div role="grid" aria-rowcount={rows.length + 1} tabIndex={-1} onKeyDown={onKeyDown}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-20 w-10 bg-background">
                <Checkbox
                  checked={allSelected}
                  indeterminate={selected.size > 0 && !allSelected}
                  tabIndex={-1}
                  onCheckedChange={(checked) =>
                    setSelected(
                      checked ? new Set(rows.map(({ employment: { id } }) => id)) : new Set(),
                    )
                  }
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
              const { employment, employee, amounts } = summary;
              const isSelected = selected.has(employment.id);

              return (
                <TableRow key={employment.id} data-state={isSelected ? "selected" : undefined}>
                  <TableCell
                    {...cellProps({ row, col: SELECT_COL })}
                    aria-selected={isSelected}
                    className={cn(
                      cellProps({ row, col: SELECT_COL }).className,
                      "sticky left-0 z-10 w-10 bg-background",
                      isSelected && "bg-muted",
                    )}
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
                    const key = insuredKey({
                      employmentId: employment.id,
                      insuranceKey: insurance.key,
                    });
                    const checked = edits.get(key) ?? saved.has(key);
                    const position = { row, col: FIRST_INSURANCE_COL + index };
                    const changed = checked !== saved.has(key);

                    return (
                      <TableCell
                        key={insurance.key}
                        {...cellProps(position)}
                        aria-checked={checked}
                        className={cn(
                          cellProps(position).className,
                          "border-l",
                          changed && "bg-primary/10",
                        )}
                      >
                        {checked ? (
                          <CheckIcon className="mx-auto size-4 text-primary" />
                        ) : (
                          <span className="mx-auto block size-1 rounded-full bg-border" />
                        )}
                      </TableCell>
                    );
                  })}

                  <TableCell className="border-l text-right tabular-nums">
                    {amounts.length === 0 ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        nativeButton={false}
                        tabIndex={cellProps({ row, col: PENSION_COL }).tabIndex}
                        id={cellProps({ row, col: PENSION_COL }).id}
                        onFocus={() => setActive({ row, col: PENSION_COL })}
                        render={<Link to={pensionPath(summary)} />}
                      >
                        <Plus />
                        {i18n.core.action.add}
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span>{amounts.map(formatAmountPerPeriod).join(" / ")}</span>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          nativeButton={false}
                          aria-label={i18n.core.action.edit}
                          tabIndex={cellProps({ row, col: PENSION_COL }).tabIndex}
                          id={cellProps({ row, col: PENSION_COL }).id}
                          onFocus={() => setActive({ row, col: PENSION_COL })}
                          render={<Link to={pensionPath(summary)} />}
                        >
                          <Pencil />
                        </Button>
                      </span>
                    )}
                  </TableCell>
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
