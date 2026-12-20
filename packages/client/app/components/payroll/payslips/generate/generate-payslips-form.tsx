import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const GeneratePayslipsForm = ({
  onAction,
  pending,
  children,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  children: React.ReactNode;
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })}>
      <FieldGroup>
        {children}

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.batches.submit)}>
            {pending ? i18n.payslips.state.creating : i18n.core.action.generate}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
