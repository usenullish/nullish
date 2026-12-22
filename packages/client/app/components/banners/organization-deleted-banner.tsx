import { useState } from "react";
import { Info } from "lucide-react";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatRelativeDays } from "~/kit/format/date.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";
import { Banner } from "~/ui/components/banner";

type DeletedAt = NonNullable<Api["Organizations"]["Client"]["Organization"]["deletedAt"]>;

export const OrganizationDeletedBanner = () => {
  const organization = useOrganization();

  if (isNullish(organization.deletedAt)) {
    return null;
  }

  return (
    <DeletedBanner key={organization.deletedAt.getTime()} deletedAt={organization.deletedAt} />
  );
};

const DeletedBanner = ({ deletedAt }: { deletedAt: DeletedAt }) => {
  const { i18n } = useI18n();
  const formatRelativeDays = useFormatRelativeDays();
  const [now] = useState(() => new Date());

  return (
    <Banner variant="destructive">
      <Info />
      <p {...testId(testIds.organizations.deleted)}>
        {replacePlaceholders(
          deletedAt > now
            ? i18n.organizations.text.deletion_scheduled
            : i18n.organizations.text.deleted,
          {
            "{when}": formatRelativeDays({ date: deletedAt, now }),
          },
        )}
      </p>
    </Banner>
  );
};
