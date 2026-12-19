import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { Button } from "~/ui/components/button";
import { DocumentType } from "@usenullish/nullish-schema/db";
import { OrganizationPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const DocumentTemplatesToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterSelect
          name="type"
          label={i18n.core.label.type}
          options={Object.values(DocumentType).map((value) => ({
            value,
            label: i18n.document_templates.type[value],
          }))}
        />
      </ListFilters>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={OrganizationPath.create({
                organizationId: organization.id,
              }).toSettings({ path: "/document-templates/new" })}
            />
          }
        >
          <Plus />
          {i18n.document_templates.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
