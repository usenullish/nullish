import { nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Pagination } from "~/components/core/pagination";
import { SalaryDeclarationTable } from "~/components/payroll/reports/salary-declaration-table";
import { SalaryDeclarationTotals } from "~/components/payroll/reports/salary-declaration-totals";
import { SalaryDeclarationYear } from "~/components/payroll/reports/salary-declaration-year";

export const SalaryDeclaration = ({
  year,
  declaration,
}: {
  year: number;
  declaration: Option<Api["SalaryDeclaration"]["Client"]["GetSalaryDeclarationResponse"]>;
}) => (
  <div className="flex flex-col gap-4">
    <div>
      <SalaryDeclarationYear year={year} />
    </div>

    {nonNullish(declaration) && (
      <>
        <SalaryDeclarationTable lines={declaration.lines} />
        <Pagination count={declaration.lines.length} />
        <SalaryDeclarationTotals totals={declaration.totals} />
      </>
    )}
  </div>
);
