import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { ContactFields } from "~/components/billing/clients/contacts/contact-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const NewContactForm = ({
  onAction,
  pending,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.contacts.action.create}</h1>

        <ContactFields />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.contacts.create)}>
            {pending ? i18n.contacts.state.creating : i18n.contacts.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
