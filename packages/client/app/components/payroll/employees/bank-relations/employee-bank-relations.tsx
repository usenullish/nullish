import { Link, useSearchParams } from "react-router";
import { Plus } from "lucide-react";
import { formatIban, isNullish, nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { Pagination } from "~/components/core/pagination";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { EmployeeBankRelationActions } from "~/components/payroll/employees/bank-relations/employee-bank-relation-actions";
import { Button } from "~/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatDate } from "~/kit/format/date.hooks";

export const EmployeeBankRelations = ({
  bankRelations,
}: {
  bankRelations: Api["EmployeeBankRelations"]["Client"]["EmployeeBankRelation"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();
  const formatDate = useFormatDate();

  const bankRelationsPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: "/bank-relations",
  });

  const hasActive = bankRelations.some(({ disabledAt }) => isNullish(disabledAt));

  const [searchParams] = useSearchParams();
  const includeDisabled = searchParams.get("includeDisabled") === "true";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterSelect
            name="includeDisabled"
            label={i18n.employee_bank_relations.label.status}
            emptyLabel={i18n.employee_bank_relations.label.active}
            options={[{ value: "true", label: i18n.core.label.all }]}
          />
        </ListFilters>

        {!hasActive && (
          <WriteGuard>
            <Button nativeButton={false} render={<Link to={`${bankRelationsPath}/new`} />}>
              <Plus />
              {i18n.employee_bank_relations.action.add}
            </Button>
          </WriteGuard>
        )}
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.core.label.name}</TableHead>
            <TableHead>{i18n.bank_relations.label.iban}</TableHead>
            <TableHead>{i18n.employee_bank_relations.label.account_holder}</TableHead>
            {includeDisabled && <TableHead>{i18n.employee_bank_relations.label.status}</TableHead>}
            <TableHead className="w-px" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {bankRelations.length === 0 ? (
            <TableRow>
              <TableCell colSpan={includeDisabled ? 5 : 4} className="text-muted-foreground">
                {includeDisabled
                  ? i18n.bank_relations.text.empty
                  : i18n.employee_bank_relations.text.empty_active}
              </TableCell>
            </TableRow>
          ) : (
            bankRelations.map((bankRelation) => (
              <TableRow key={bankRelation.id}>
                <TableCell>{bankRelation.name}</TableCell>
                <TableCell className="font-mono">{formatIban(bankRelation.iban)}</TableCell>
                <TableCell>{bankRelation.accountHolder}</TableCell>
                {includeDisabled && (
                  <TableCell className="text-muted-foreground">
                    {nonNullish(bankRelation.disabledAt) &&
                      replacePlaceholders(i18n.employee_bank_relations.text.disabled_on, {
                        "{date}": formatDate(bankRelation.disabledAt),
                      })}
                  </TableCell>
                )}
                <TableCell className="w-px">
                  <EmployeeBankRelationActions
                    bankRelation={bankRelation}
                    bankRelationPath={`${bankRelationsPath}/${bankRelation.id}`}
                  />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Pagination count={bankRelations.length} />
    </div>
  );
};
