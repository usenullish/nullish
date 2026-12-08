import type { Option } from "@usenullish/nullish-common";
import { Button } from "~/ui/components/button";
import { CreateMore, CreateMoreTitle } from "~/components/core/create-more";
import { Field, FieldGroup } from "~/ui/components/field";
import { ClientFields } from "~/components/billing/clients/form/client-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const NewClientForm = ({
  onAction,
  pending,
  createMore,
  onCreateMoreChange,
  created,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  createMore: boolean;
  onCreateMoreChange: (checked: boolean) => void;
  created: Option<string>;
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <CreateMoreTitle title={i18n.clients.action.create} created={created} />

        <ClientFields />

        <Field className="flex-col-reverse">
          <CreateMore checked={createMore} onCheckedChange={onCreateMoreChange} />

          <Button type="submit" disabled={pending} {...testId(testIds.clients.create)}>
            {pending ? i18n.clients.state.creating : i18n.clients.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
