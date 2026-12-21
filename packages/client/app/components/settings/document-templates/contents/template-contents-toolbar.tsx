import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { useDocumentTemplate } from "~/context/contexts/document-template.context";
import { Button } from "~/ui/components/button";
import { OrganizationPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const TemplateContentsToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const template = useDocumentTemplate();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xs font-medium">{i18n.template_contents.text.title}</h2>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={OrganizationPath.create({
                organizationId: organization.id,
              }).toSettings({ path: `/document-templates/${template.id}/new` })}
            />
          }
        >
          <Plus />
          {i18n.template_contents.action.add}
        </Button>
      </WriteGuard>
    </div>
  );
};
