import { Link } from "react-router";
import { Plus } from "lucide-react";
import { Button } from "~/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const AddRateMenu = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />} {...testId(testIds.contributionRates.add)}>
        <Plus />
        {i18n.core.action.add}
      </DropdownMenuTrigger>

      <DropdownMenuContent className="min-w-44" align="end">
        <DropdownMenuItem
          render={
            <Link
              to={PayrollPath.create({
                organizationId: organization.id,
              }).to({ path: "/settings/contributions/new" })}
            />
          }
          {...testId(testIds.contributionRates.addRate)}
        >
          {i18n.contributions.text.contribution_rate}
        </DropdownMenuItem>
        <DropdownMenuItem
          render={
            <Link
              to={PayrollPath.create({
                organizationId: organization.id,
              }).to({ path: "/settings/admin-costs/new" })}
            />
          }
          {...testId(testIds.contributionRates.addAdminCost)}
        >
          {i18n.admin_costs.text.admin_costs}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
