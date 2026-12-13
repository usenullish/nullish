import { useState, type KeyboardEvent } from "react";
import { cn } from "cn";
import { Link, useNavigate } from "react-router";
import { isNullish, nonNullish } from "@usenullish/nullish-common";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { useCurrencies } from "~/context/contexts/currencies.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { FilterDate, FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
import { Pagination } from "~/components/core/pagination";
import { CheckIcon, ChevronDown, Pencil, Plus } from "lucide-react";
import { Button } from "~/ui/components/button";
import { Checkbox } from "~/ui/components/checkbox";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";
import { useContractName } from "~/components/payroll/insurances/insurance-select";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/ui/components/tooltip";
import { InsureSelection } from "~/components/payroll/insurances/insure-selection";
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
import { MOCK_CONTRACTS } from "~/components/payroll/insurances/insurances.mocks";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];
type IndividualContributionAmount =
  Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];

type CellPosition = { row: number; col: number };

const SELECT_COL = 0;
const FIRST_CONTRACT_COL = 1;
const PENSION_COL = FIRST_CONTRACT_COL + MOCK_CONTRACTS.length;
const LAST_COL = PENSION_COL;

const cellId = ({ row, col }: CellPosition): string => `insurances-cell-${row}-${col}`;

const insuredKey = ({ employmentId, contractId }: { employmentId: string; contractId: string }) =>
  `${employmentId}:${contractId}`;

const insuredFromSummaries = (summaries: InsuranceSummary[]): Set<string> =>
  new Set(
    summaries.flatMap(({ employment, contributions }) =>
      contributions
        .map(({ contribution, code }) =>
          MOCK_CONTRACTS.find(
            (contract) => contract.contribution === contribution && contract.code === (code ?? ""),
          ),
        )
        .filter(nonNullish)
        .map(({ id }) => insuredKey({ employmentId: employment.id, contractId: id })),
    ),
  );

const formatRate = (rate: number): string => `${rate}%`;

export const InsurancesGrid = ({
  summaries,
  validOn,
}: {
  summaries: InsuranceSummary[];
  validOn: string;
}) => {
  const { i18n } = useI18n();
  const currencies = useCurrencies();
  const formatAmount = useFormatAmount();
  const [savedInsured, setSavedInsured] = useState(() => insuredFromSummaries(summaries));
  const [insured, setInsured] = useState(() => insuredFromSummaries(summaries));
  const [selected, setSelected] = useState(() => new Set<string>());
  const [active, setActive] = useState<CellPosition>({ row: 0, col: FIRST_CONTRACT_COL });
  const [anchorRow, setAnchorRow] = useState(0);
  const contractName = useContractName();
  const organization = useOrganization();
  const navigate = useNavigate();

  const pensionPath = ({ employee, amounts }: InsuranceSummary) =>
    PayrollPath.create({ organizationId: organization.id }).to({
      path:
        amounts.length === 0
          ? `/employees/${employee.id}/insurances/new`
          : `/employees/${employee.id}/insurances`,
    });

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

  const lastRow = rows.length - 1;

  const focusCell = (position: CellPosition) => {
    setActive(position);
    document.getElementById(cellId(position))?.focus();
  };

  const toggleInsured = ({
    employmentId,
    contractId,
  }: {
    employmentId: string;
    contractId: string;
  }) =>
    setInsured((current) => {
      const next = new Set(current);
      const key = insuredKey({ employmentId, contractId });
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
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

  const applyToSelection = ({ contractId, insure }: { contractId: string; insure: boolean }) =>
    setInsured((current) => {
      const next = new Set(current);
      for (const employmentId of selected) {
        const key = insuredKey({ employmentId, contractId });
        if (insure) {
          next.add(key);
        } else {
          next.delete(key);
        }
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

    const contract = MOCK_CONTRACTS[col - FIRST_CONTRACT_COL];
    if (contract !== undefined) {
      toggleInsured({ employmentId: summary.employment.id, contractId: contract.id });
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

  const changedInsured = [
    ...[...insured].filter((key) => !savedInsured.has(key)),
    ...[...savedInsured].filter((key) => !insured.has(key)),
  ];

  const changes = changedInsured.length;

  const save = () => {
    setSavedInsured(new Set(insured));
  };

  const discard = () => {
    setInsured(new Set(savedInsured));
  };

  const contributionOptions = Object.values(OrganizationContribution).map((value) => ({
    value,
    label: i18n.contributions.organization_contribution[value],
  }));

  const allSelected = rows.length > 0 && rows.every(({ employment: { id } }) => selected.has(id));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterText name="search" label={i18n.core.label.search} />
          <FilterSelect name="insuredIn" label="Insured in" options={contributionOptions} />
          <FilterSelect name="notInsuredIn" label="Not insured in" options={contributionOptions} />
          <FilterDate name="validOn" label={i18n.core.label.valid_on} fallback={validOn} />
        </ListFilters>

        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={changes === 0} onClick={save}>
            Save
          </Button>

          <Button variant="outline" disabled={changes === 0} onClick={discard}>
            Discard
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={selected.size === 0}
              render={<Button variant="outline" />}
            >
              Actions
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44">
              <DropdownMenuItem onClick={() => setInsureOpen(true)}>Insure in…</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRemoveOpen(true)}>Remove from…</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setSelected(new Set())}>
                Clear selection
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <InsureSelection
            count={selected.size}
            open={insureOpen}
            onOpenChange={setInsureOpen}
            onConfirm={(contractId) => applyToSelection({ contractId, insure: true })}
          />

          <RemoveSelection
            count={selected.size}
            open={removeOpen}
            onOpenChange={setRemoveOpen}
            onConfirm={(contractId) => applyToSelection({ contractId, insure: false })}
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
              <TableHead className="sticky left-10 z-20 min-w-44 bg-background">Employee</TableHead>
              {MOCK_CONTRACTS.map((contract) => (
                <TableHead key={contract.id} className="h-auto min-w-28 border-l py-2 text-center">
                  <Tooltip>
                    <TooltipTrigger render={<div className="cursor-help" />}>
                      <div>
                        {contract.insurance}
                        {contract.code !== "" && (
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            {contract.code}
                          </span>
                        )}
                      </div>
                      <div className="font-normal text-muted-foreground">
                        {formatRate(contract.employeeRate)} / {formatRate(contract.employerRate)}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>{contractName(contract)}</TooltipContent>
                  </Tooltip>
                </TableHead>
              ))}
              <TableHead className="h-auto min-w-40 border-l py-2 text-center">
                <Tooltip>
                  <TooltipTrigger render={<div className="cursor-help" />}>BVG</TooltipTrigger>
                  <TooltipContent>Occupational pension (BVG)</TooltipContent>
                </Tooltip>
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

                  {MOCK_CONTRACTS.map((contract, index) => {
                    const checked = insured.has(
                      insuredKey({ employmentId: employment.id, contractId: contract.id }),
                    );
                    const position = { row, col: FIRST_CONTRACT_COL + index };
                    const changed =
                      checked !==
                      savedInsured.has(
                        insuredKey({ employmentId: employment.id, contractId: contract.id }),
                      );

                    return (
                      <TableCell
                        key={contract.id}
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
