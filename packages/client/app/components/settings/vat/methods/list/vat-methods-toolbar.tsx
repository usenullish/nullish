import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { AccountingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const VatMethodsToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex justify-end">
      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={AccountingPath.create({
                organizationId: organization.id,
              }).to({ path: "/vat/methods/new" })}
            />
          }
        >
          <Plus />
          {i18n.vat.action.methods_create}
        </Button>
      </WriteGuard>
    </div>
  );
};
