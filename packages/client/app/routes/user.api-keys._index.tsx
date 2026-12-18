import type { Route } from "./+types/user.api-keys._index";
import { useLocation } from "react-router";
import { UserApiKeysServer } from "~/context/server/user+api-keys.server";
import { ApiKeysTable } from "~/components/user/api-keys/list/api-keys-table";
import { WizardLayout } from "~/components/layout/wizard-layout";
import { useI18n } from "~/kit/i18n/i18n.context";
import { ApiKeysToolbar } from "~/components/user/api-keys/list/api-keys-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await UserApiKeysServer.create().list(args);
};

const UserApiKeysPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();

  const location = useLocation();
  const from = location.state?.from?.pathname;
  const closeTo = from ?? "/";

  return (
    <WizardLayout title={i18n.api_keys.text.title} closeTo={closeTo}>
      <ApiKeysToolbar />

      <ApiKeysTable apiKeys={loaderData?.apiKeys ?? []} />
    </WizardLayout>
  );
};

export default UserApiKeysPage;
