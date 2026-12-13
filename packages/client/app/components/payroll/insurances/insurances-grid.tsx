import { useState, type KeyboardEvent } from "react";
import { cn } from "cn";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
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
import {
  MOCK_CONTRACTS,
  MOCK_EMPLOYEES,
  MOCK_INSURED,
  MOCK_PENSION_AMOUNTS,
} from "~/components/payroll/insurances/insurances.mocks";

type CellPosition = { row: number; col: number };

const SELECT_COL = 0;
const FIRST_CONTRACT_COL = 1;
const PENSION_COL = FIRST_CONTRACT_COL + MOCK_CONTRACTS.length;
const LAST_COL = PENSION_COL;

const cellId = ({ row, col }: CellPosition): string => `insurances-cell-${row}-${col}`;

const insuredKey = ({ employeeId, contractId }: { employeeId: string; contractId: string }) =>
  `${employeeId}:${contractId}`;

const formatRate = (rate: number): string => `${rate}%`;

const formatAmount = (amount: number): string =>
  amount.toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const InsurancesGrid = () => {
  const [searchParams] = useSearchParams();
  const [savedInsured, setSavedInsured] = useState(() => new Set(MOCK_INSURED));
  const [insured, setInsured] = useState(() => new Set(MOCK_INSURED));
  const [selected, setSelected] = useState(() => new Set<string>());
  const [active, setActive] = useState<CellPosition>({ row: 0, col: FIRST_CONTRACT_COL });
  const [anchorRow, setAnchorRow] = useState(0);
  const contractName = useContractName();
  const organization = useOrganization();
  const navigate = useNavigate();

  const pensionPath = (employeeId: string) =>
    PayrollPath.create({ organizationId: organization.id }).to({
      path:
        MOCK_PENSION_AMOUNTS[employeeId] === undefined
          ? `/employees/${employeeId}/insurances/new`
          : `/employees/${employeeId}/insurances/${employeeId}/edit`,
    });
  const [insureOpen, setInsureOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const search = (searchParams.get("search") ?? "").trim().toLowerCase();
  const insuredIn = searchParams.get("insuredIn") ?? "";
  const notInsuredIn = searchParams.get("notInsuredIn") ?? "";

  const rows = MOCK_EMPLOYEES.filter(
    ({ id, firstName, lastName }) =>
      (search === "" || `${firstName} ${lastName}`.toLowerCase().includes(search)) &&
      (insuredIn === "" || insured.has(insuredKey({ employeeId: id, contractId: insuredIn }))) &&
      (notInsuredIn === "" ||
        !insured.has(insuredKey({ employeeId: id, contractId: notInsuredIn }))),
  );

  const lastRow = rows.length - 1;

  const focusCell = (position: CellPosition) => {
    setActive(position);
    document.getElementById(cellId(position))?.focus();
  };

  const toggleInsured = ({ employeeId, contractId }: { employeeId: string; contractId: string }) =>
    setInsured((current) => {
      const next = new Set(current);
      const key = insuredKey({ employeeId, contractId });
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });

  const toggleSelected = (employeeId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(employeeId)) {
        next.delete(employeeId);
      } else {
        next.add(employeeId);
      }
      return next;
    });

  const selectRange = ({ from, to }: { from: number; to: number }) => {
    const [start, end] = from <= to ? [from, to] : [to, from];
    setSelected(new Set(rows.slice(start, end + 1).map(({ id }) => id)));
  };

  const applyToSelection = ({ contractId, insure }: { contractId: string; insure: boolean }) =>
    setInsured((current) => {
      const next = new Set(current);
      for (const employeeId of selected) {
        const key = insuredKey({ employeeId, contractId });
        if (insure) {
          next.add(key);
        } else {
          next.delete(key);
        }
      }
      return next;
    });

  const activate = ({ row, col }: CellPosition) => {
    const employee = rows[row];
    if (employee === undefined) {
      return;
    }

    if (col === SELECT_COL) {
      toggleSelected(employee.id);
      setAnchorRow(row);
      return;
    }

    if (col === PENSION_COL) {
      void navigate(pensionPath(employee.id));
      return;
    }

    const contract = MOCK_CONTRACTS[col - FIRST_CONTRACT_COL];
    if (contract !== undefined) {
      toggleInsured({ employeeId: employee.id, contractId: contract.id });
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
          setSelected(new Set(rows.map(({ id }) => id)));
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

  const allSelected = rows.length > 0 && rows.every(({ id }) => selected.has(id));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterText name="search" label="Search" />
          <FilterSelect
            name="insuredIn"
            label="Insured in"
            options={MOCK_CONTRACTS.map((contract) => ({
              value: contract.id,
              label: contractName(contract),
            }))}
          />
          <FilterSelect
            name="notInsuredIn"
            label="Not insured in"
            options={MOCK_CONTRACTS.map((contract) => ({
              value: contract.id,
              label: contractName(contract),
            }))}
          />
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
                    setSelected(checked ? new Set(rows.map(({ id }) => id)) : new Set())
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
                  <TooltipTrigger render={<div className="cursor-help" />}>
                    <div>BVG</div>
                    <div className="font-normal text-muted-foreground">CHF / month</div>
                  </TooltipTrigger>
                  <TooltipContent>Occupational pension (BVG)</TooltipContent>
                </Tooltip>
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {rows.map((employee, row) => {
              const isSelected = selected.has(employee.id);
              const pension = MOCK_PENSION_AMOUNTS[employee.id];

              return (
                <TableRow key={employee.id} data-state={isSelected ? "selected" : undefined}>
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
                      <span className="text-muted-foreground">{employee.position}</span>
                    </div>
                  </TableCell>

                  {MOCK_CONTRACTS.map((contract, index) => {
                    const checked = insured.has(
                      insuredKey({ employeeId: employee.id, contractId: contract.id }),
                    );
                    const position = { row, col: FIRST_CONTRACT_COL + index };
                    const changed =
                      checked !==
                      savedInsured.has(
                        insuredKey({ employeeId: employee.id, contractId: contract.id }),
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
                    {pension === undefined ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        tabIndex={cellProps({ row, col: PENSION_COL }).tabIndex}
                        id={cellProps({ row, col: PENSION_COL }).id}
                        onFocus={() => setActive({ row, col: PENSION_COL })}
                        render={<Link to={pensionPath(employee.id)} />}
                      >
                        <Plus />
                        Add
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span>
                          {formatAmount(pension.employee)}
                          <span className="text-muted-foreground">
                            {" "}
                            / {formatAmount(pension.employer)}
                          </span>
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Edit"
                          tabIndex={cellProps({ row, col: PENSION_COL }).tabIndex}
                          id={cellProps({ row, col: PENSION_COL }).id}
                          onFocus={() => setActive({ row, col: PENSION_COL })}
                          render={<Link to={pensionPath(employee.id)} />}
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
