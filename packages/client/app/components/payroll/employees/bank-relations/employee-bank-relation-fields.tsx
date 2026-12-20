import { useId, useState } from "react";
import { formatIban, isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const IBAN_PLACEHOLDER = "CH93 0076 2011 6238 5295 7";

export const EmployeeBankRelationFields = ({
  bankRelation,
}: {
  bankRelation?: Api["EmployeeBankRelations"]["Client"]["EmployeeBankRelation"];
}) => {
  const { i18n } = useI18n();
  const nameId = useId();
  const ibanId = useId();
  const accountHolderId = useId();

  const [iban, setIban] = useState(isNullish(bankRelation) ? "" : formatIban(bankRelation.iban));

  return (
    <>
      <Field>
        <FieldLabel htmlFor={nameId}>{i18n.core.label.name}</FieldLabel>
        <Input
          id={nameId}
          name="name"
          defaultValue={bankRelation?.name}
          autoFocus
          required
          {...testId(testIds.employeeBankRelations.name)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={ibanId}>{i18n.bank_relations.label.iban}</FieldLabel>
        <Input
          id={ibanId}
          name="iban"
          value={iban}
          onChange={($event) => setIban($event.target.value)}
          placeholder={IBAN_PLACEHOLDER}
          required
          {...testId(testIds.employeeBankRelations.iban)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={accountHolderId}>
          {i18n.employee_bank_relations.label.account_holder}
        </FieldLabel>
        <Input
          id={accountHolderId}
          name="accountHolder"
          defaultValue={bankRelation?.accountHolder ?? undefined}
          placeholder={i18n.employee_bank_relations.label.account_holder_placeholder}
        />
      </Field>
    </>
  );
};
