import { Link } from "react-router";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const NoInsurances = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const [beforeLink, afterLink] = i18n.insurances.text.no_insurances.split("{link}");

  return (
    <p className="text-xs text-muted-foreground">
      {beforeLink}
      <Link
        to={PayrollPath.create({ organizationId: organization.id }).toSettings({
          path: "/contributions",
        })}
        className="underline underline-offset-4 hover:text-foreground"
      >
        {i18n.insurances.text.no_insurances_link}
      </Link>
      {afterLink}
    </p>
  );
};
