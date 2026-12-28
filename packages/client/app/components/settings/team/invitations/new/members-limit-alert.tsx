import { TriangleAlert } from "lucide-react";
import { isNullish } from "@usenullish/nullish-common";
import { Alert, AlertDescription } from "~/ui/components/alert";
import { useOptionalSubscription } from "~/context/contexts/subscription.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const MembersLimitAlert = () => {
  const { i18n } = useI18n();
  const members = useOptionalSubscription()?.plan.rules?.members;

  if (isNullish(members) || members.remaining > 0) {
    return null;
  }

  return (
    <Alert variant="warning" className="mb-8" {...testId(testIds.invitations.limitReached)}>
      <TriangleAlert />
      <AlertDescription>
        {replacePlaceholders(i18n.invitations.text.limit_reached, {
          "{max}": String(members.max),
        })}
      </AlertDescription>
    </Alert>
  );
};
