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

export const AddRateMenu = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />}>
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
        >
          {i18n.admin_costs.text.admin_costs}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
