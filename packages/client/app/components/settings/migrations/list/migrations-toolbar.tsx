import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { Button } from "~/ui/components/button";
import { OrganizationPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const MigrationsToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={OrganizationPath.create({ organizationId: organization.id }).to({
                path: "/migrations/new",
              })}
            />
          }
        >
          <Plus />
          {i18n.migrations.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
