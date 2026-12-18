import { useI18n } from "~/kit/i18n/i18n.context";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const WorkingSchedulesToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={PayrollPath.create({
                organizationId: organization.id,
              }).to({ path: "/settings/working-schedules/new" })}
            />
          }
        >
          <Plus />
          {i18n.working_schedules.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
