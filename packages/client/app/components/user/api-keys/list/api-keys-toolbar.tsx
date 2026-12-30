import { Link } from "react-router";
import { Plus } from "lucide-react";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ApiKeysToolbar = () => {
  const { i18n } = useI18n();

  return (
    <div className="flex justify-end">
      <Button
        nativeButton={false}
        render={<Link to="/user/api-keys/new" />}
        {...testId(testIds.apiKeys.add)}
      >
        <Plus />
        {i18n.api_keys.action.create}
      </Button>
    </div>
  );
};
