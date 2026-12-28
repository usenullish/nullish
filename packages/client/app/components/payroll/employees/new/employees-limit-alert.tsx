import { TriangleAlert } from "lucide-react";
import { isNullish, nonNullish } from "@usenullish/nullish-common";
import { Alert, AlertDescription } from "~/ui/components/alert";
import { useOptionalSubscription } from "~/context/contexts/subscription.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const EmployeesLimitAlert = ({ className }: { className: string }) => {
  const { i18n } = useI18n();
  const rules = useOptionalSubscription()?.plan.rules;

  if (isNullish(rules)) {
    return null;
  }

  const { employees } = rules;

  if (nonNullish(employees) && employees.remaining > 0) {
    return null;
  }

  return (
    <Alert variant="warning" className={className} {...testId(testIds.employees.limitReached)}>
      <TriangleAlert />
      <AlertDescription>
        {isNullish(employees)
          ? i18n.employees.text.not_included
          : replacePlaceholders(i18n.employees.text.limit_reached, {
              "{max}": String(employees.max),
            })}
      </AlertDescription>
    </Alert>
  );
};
