import { Link } from "react-router";
import { Plus } from "lucide-react";
import { Button } from "~/ui/components/button";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { useOrganization } from "~/context/contexts/organization.context";
import { BankingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const BankRelationsToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={BankingPath.create({ organizationId: organization.id }).to({ path: "/new" })}
            />
          }
        >
          <Plus />
          {i18n.bank_relations.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
