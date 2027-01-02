export enum CheckConstraint {
  DEBIT_OR_CREDIT_ONE_POSITIVE = "debit_or_credit_one_positive",
  DEBIT_OR_CREDIT_NOT_BOTH = "debit_or_credit_not_both",
}

export const CHECK_CONSTRAINT_MESSAGES: Record<CheckConstraint, string> = {
  [CheckConstraint.DEBIT_OR_CREDIT_ONE_POSITIVE]: "Each posting needs a debit or a credit above 0",
  [CheckConstraint.DEBIT_OR_CREDIT_NOT_BOTH]: "A posting cannot have both a debit and a credit",
};
