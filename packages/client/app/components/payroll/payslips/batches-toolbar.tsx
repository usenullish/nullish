import { useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import { useOrganization } from "~/context/contexts/organization.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const BatchesToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const [currentYear] = useState(() => new Date().getFullYear());

  const years = [1, 0, -1, -2, -3, -4].map((offset) => `${currentYear + offset}`);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterSelect
          name="year"
          label={i18n.payslips.label.year}
          defaultValue={`${currentYear}`}
          options={years.map((year) => ({ value: year, label: year }))}
        />
        <FilterSelect
          name="status"
          label={i18n.core.label.status}
          options={Object.values(BatchStatus).map((value) => ({
            value,
            label: i18n.payslips.status[value],
          }))}
        />
      </ListFilters>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={PayrollPath.create({ organizationId: organization.id }).to({
                path: "/payslips/new",
              })}
            />
          }
          {...testId(testIds.batches.generate)}
        >
          <Plus />
          {i18n.payslips.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
