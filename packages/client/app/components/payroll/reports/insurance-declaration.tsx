import { nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Pagination } from "~/components/core/pagination";
import { InsuranceDeclarationSelect } from "~/components/payroll/reports/insurance-declaration-select";
import { InsuranceDeclarationTable } from "~/components/payroll/reports/insurance-declaration-table";
import { InsuranceDeclarationTotals } from "~/components/payroll/reports/insurance-declaration-totals";
import { DeclarationYear } from "~/components/payroll/reports/declaration-year";

export const InsuranceDeclaration = ({
  year,
  declaration,
}: {
  year: number;
  declaration: Option<Api["InsuranceDeclaration"]["Client"]["GetInsuranceDeclarationResponse"]>;
}) => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-wrap items-center gap-2">
      <DeclarationYear year={year} />
      <InsuranceDeclarationSelect />
    </div>

    {nonNullish(declaration) && (
      <>
        <InsuranceDeclarationTable lines={declaration.lines} />
        <Pagination count={declaration.lines.length} />
        <InsuranceDeclarationTotals totals={declaration.totals} />
      </>
    )}
  </div>
);
