import { useState } from "react";
import { Link } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { SUBSCRIPTION_PLANS_PATH } from "@usenullish/nullish-schema/server";
import { OrganizationPath, UnscopedPath } from "~/navigation";
import { CenteredLayout } from "~/components/layout/centered-layout";
import { OrganizationDeletedBanner } from "~/components/banners/organization-deleted-banner";
import { DeleteOrganization } from "~/components/settings/organizations/delete/delete-organization";
import { SubscriptionProvider } from "@usenullish/nullish-schema/db";
import { useOrganization } from "~/context/contexts/organization.context";
import { useOptionalSubscription } from "~/context/contexts/subscription.context";
import { useIsOrganizationAdmin } from "~/context/hooks/memberships.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { Button } from "~/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/ui/components/card";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const OrganizationLocked = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const isAdmin = useIsOrganizationAdmin({ organizationId: organization.id });
  const subscription = useOptionalSubscription();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const choosePlan =
    isAdmin &&
    isNullish(organization.deletedAt) &&
    subscription?.plan.provider === SubscriptionProvider.SELF;

  return (
    <>
      <div className="fixed inset-x-0 top-0">
        <OrganizationDeletedBanner />
      </div>

      <CenteredLayout>
        <Card className="w-full max-w-sm" {...testId(testIds.organizations.locked)}>
          <CardHeader>
            <CardTitle className="text-lg">
              {replacePlaceholders(i18n.organizations.text.locked_title, {
                "{name}": organization.name,
              })}
            </CardTitle>
            <CardDescription>{i18n.organizations.text.locked_description}</CardDescription>
          </CardHeader>

          <CardContent className="grid gap-2">
            {choosePlan && (
              <Button
                className="w-full"
                nativeButton={false}
                render={
                  <Link
                    to={OrganizationPath.create({ organizationId: organization.id }).to({
                      path: SUBSCRIPTION_PLANS_PATH,
                    })}
                  />
                }
                {...testId(testIds.organizations.seePlans)}
              >
                {i18n.organizations.action.see_plans}
              </Button>
            )}

            {isAdmin && isNullish(organization.deletedAt) && (
              <>
                <Button
                  type="button"
                  variant="destructive"
                  className="w-full"
                  onClick={() => setDeleteOpen(true)}
                >
                  {i18n.organizations.action.delete}
                </Button>

                <DeleteOrganization
                  organization={organization}
                  open={deleteOpen}
                  onOpenChange={setDeleteOpen}
                />
              </>
            )}

            <Button
              className="w-full"
              variant={choosePlan ? "outline" : "default"}
              nativeButton={false}
              render={<Link to={UnscopedPath.create().toOrganizations()} />}
              {...testId(testIds.organizations.backToOrganizations)}
            >
              {i18n.organizations.action.back_to_organizations}
            </Button>
          </CardContent>
        </Card>
      </CenteredLayout>
    </>
  );
};
