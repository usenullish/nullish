import {
  BigIntCodec,
  DateCodec,
  nonNullish,
  TimestampCodec,
  encodeWithCodecs,
} from "@usenullish/nullish-common";
import { OrganizationSubscriptionStatus } from "../db/constants/subscriptions";
import type { Records } from "../records";
import type { Composites } from "../composites";
import type { Reports } from "../reports";
import type { Services } from "../services";
import { PayslipSummarySchema } from "./api/payslip-summaries";

export const encodeAuditFieldsResponse = <T extends { updatedAt: Date; createdAt: Date }>(
  value: T,
) => ({
  ...value,
  createdAt: encodeWithCodecs({ schema: TimestampCodec, value: value.createdAt }),
  updatedAt: encodeWithCodecs({ schema: TimestampCodec, value: value.updatedAt }),
});

export const encodeInvitationResponse = <
  T extends { updatedAt: Date; createdAt: Date; expiresAt: Date },
>(
  invitation: T,
) => ({
  ...encodeAuditFieldsResponse(invitation),
  expiresAt: encodeWithCodecs({ schema: TimestampCodec, value: invitation.expiresAt }),
});

export const encodeSubscriptionResponse = (
  subscription: Records["Subscription"]["Subscriptions"]["Select"],
) => ({
  ...encodeAuditFieldsResponse(subscription),
  periodEnd: nonNullish(subscription.periodEnd)
    ? encodeWithCodecs({ schema: TimestampCodec, value: subscription.periodEnd })
    : null,
  cancelAt: nonNullish(subscription.cancelAt)
    ? encodeWithCodecs({ schema: TimestampCodec, value: subscription.cancelAt })
    : null,
});

const encodeSubscriptionOrganizationResponse = (
  organization: Composites["SubscriptionSummaries"]["Select"]["organization"],
) => {
  if (organization.status === OrganizationSubscriptionStatus.LOCKED) {
    return organization;
  }

  if (organization.status === OrganizationSubscriptionStatus.GRACE) {
    return {
      ...organization,
      expiresAt: encodeWithCodecs({ schema: TimestampCodec, value: organization.expiresAt }),
    };
  }

  return {
    ...organization,
    expiresAt: nonNullish(organization.expiresAt)
      ? encodeWithCodecs({ schema: TimestampCodec, value: organization.expiresAt })
      : null,
  };
};

export const encodeSubscriptionSummaryResponse = ({
  subscription,
  plan,
  product,
  organization,
}: Composites["SubscriptionSummaries"]["Select"]) => ({
  subscription: encodeSubscriptionResponse(subscription),
  plan,
  product,
  organization: encodeSubscriptionOrganizationResponse(organization),
});

export const encodeOrganizationResponse = (
  organization: Records["Core"]["Organizations"]["Select"],
) => ({
  ...encodeAuditFieldsResponse(organization),
  deletedAt: nonNullish(organization.deletedAt)
    ? encodeWithCodecs({ schema: TimestampCodec, value: organization.deletedAt })
    : null,
});

export const encodeBankMovementResponse = ({
  dedupeHash: _dedupeHash,
  ...movement
}: Records["Banking"]["Movements"]["Select"]) => ({
  ...encodeAuditFieldsResponse(movement),
  bookedOn: encodeWithCodecs({ schema: DateCodec, value: movement.bookedOn }),
  valueOn: nonNullish(movement.valueOn)
    ? encodeWithCodecs({ schema: DateCodec, value: movement.valueOn })
    : null,
  amount: encodeWithCodecs({ schema: BigIntCodec, value: movement.amount }),
  foreignAmount: nonNullish(movement.foreignAmount)
    ? encodeWithCodecs({ schema: BigIntCodec, value: movement.foreignAmount })
    : null,
  bankFeesAmount: nonNullish(movement.bankFeesAmount)
    ? encodeWithCodecs({ schema: BigIntCodec, value: movement.bankFeesAmount })
    : null,
});

export const encodeBankRelationSummaryResponse = ({
  bankRelation,
  movements,
  balance,
}: Composites["BankRelationSummaries"]["Select"]) => ({
  bankRelation: encodeAuditFieldsResponse(bankRelation),
  movements,
  balance: nonNullish(balance)
    ? {
        amount: encodeWithCodecs({ schema: BigIntCodec, value: balance.amount }),
        on: encodeWithCodecs({ schema: DateCodec, value: balance.on }),
      }
    : null,
});

export const encodeClientSummaryResponse = ({
  client,
  billingSettings,
}: Composites["ClientSummaries"]["Select"]) => ({
  client: encodeAuditFieldsResponse(client),
  billingSettings: nonNullish(billingSettings) ? encodeAuditFieldsResponse(billingSettings) : null,
});

export const encodeVatMethodSummaryResponse = ({
  vatMethod,
  period,
}: Composites["VatMethodSummaries"]["Select"]) => ({
  vatMethod: encodeAuditFieldsResponse(vatMethod),
  period: {
    ...encodeAuditFieldsResponse(period),
    startOn: encodeWithCodecs({ schema: DateCodec, value: period.startOn }),
    endOn: encodeWithCodecs({ schema: DateCodec, value: period.endOn }),
  },
});

export const encodeDatasetSummaryResponse = ({
  dataset,
  migration,
}: Composites["DatasetSummaries"]["Select"]) => ({
  dataset: encodeAuditFieldsResponse(dataset),
  migration: encodeAuditFieldsResponse(migration),
});

export const encodeJournalResponse = ({ entry, postings }: Composites["Journal"]["Select"]) => ({
  entry: {
    ...encodeAuditFieldsResponse(entry),
    validOn: encodeWithCodecs({ schema: DateCodec, value: entry.validOn }),
  },
  postings: postings.map((posting) => ({
    ...encodeAuditFieldsResponse(posting),
    debit: encodeWithCodecs({ schema: BigIntCodec, value: posting.debit }),
    credit: encodeWithCodecs({ schema: BigIntCodec, value: posting.credit }),
  })),
});

export const encodeInvoiceResponse = (invoice: Records["Billing"]["Invoices"]["Select"]) => ({
  ...encodeAuditFieldsResponse(invoice),
  issueOn: encodeWithCodecs({ schema: DateCodec, value: invoice.issueOn }),
  dueOn: nonNullish(invoice.dueOn)
    ? encodeWithCodecs({ schema: DateCodec, value: invoice.dueOn })
    : null,
});

export const encodeInvoiceSummaryResponse = ({
  invoice,
  client,
  clientBillingSettings,
  amounts,
}: Composites["InvoiceSummaries"]["Select"]) => ({
  invoice: encodeInvoiceResponse(invoice),
  client,
  clientBillingSettings: nonNullish(clientBillingSettings)
    ? encodeAuditFieldsResponse(clientBillingSettings)
    : null,
  amounts: {
    totals: {
      roundingDifference: encodeWithCodecs({
        schema: BigIntCodec,
        value: amounts.totals.roundingDifference,
      }),
      subtotal: encodeWithCodecs({ schema: BigIntCodec, value: amounts.totals.subtotal }),
      vat: encodeWithCodecs({ schema: BigIntCodec, value: amounts.totals.vat }),
      total: encodeWithCodecs({ schema: BigIntCodec, value: amounts.totals.total }),
    },
    balance: {
      paid: encodeWithCodecs({ schema: BigIntCodec, value: amounts.balance.paid }),
      remaining: encodeWithCodecs({ schema: BigIntCodec, value: amounts.balance.remaining }),
    },
  },
});

export const encodeLineSummaryResponse = (lineSummary: Composites["LineSummaries"]["Select"]) => ({
  ...encodeAuditFieldsResponse(lineSummary),
  unitPrice: encodeWithCodecs({ schema: BigIntCodec, value: lineSummary.unitPrice }),
  amount: encodeWithCodecs({ schema: BigIntCodec, value: lineSummary.amount }),
});

const encodeBankMovementSuggestionResponse = (
  suggestion: NonNullable<Composites["MovementSummaries"]["Select"]["suggestion"]>,
) => {
  switch (suggestion.type) {
    case "invoice":
      return {
        type: suggestion.type,
        invoiceSummary: encodeInvoiceSummaryResponse(suggestion.invoiceSummary),
      };
    case "payslip":
      return {
        type: suggestion.type,
        payslipSummary: encodeWithCodecs({
          schema: PayslipSummarySchema,
          value: suggestion.payslipSummary,
        }),
      };
  }
};

export const encodeBankMovementSummaryResponse = ({
  movement,
  suggestion,
}: Composites["MovementSummaries"]["Select"]) => ({
  movement: encodeBankMovementResponse(movement),
  suggestion: nonNullish(suggestion) ? encodeBankMovementSuggestionResponse(suggestion) : null,
});

export const encodeJournalSummaryResponse = ({
  entry,
  postings,
  invoiceJournal,
  periodJournal,
  movementJournal,
  batchJournal,
  payslipJournal,
  vatPostings,
}: Composites["JournalSummaries"]["Select"]) => ({
  entry: {
    ...encodeAuditFieldsResponse(entry),
    validOn: encodeWithCodecs({ schema: DateCodec, value: entry.validOn }),
  },
  postings: postings.map((posting) => ({
    ...encodeAuditFieldsResponse(posting),
    debit: encodeWithCodecs({ schema: BigIntCodec, value: posting.debit }),
    credit: encodeWithCodecs({ schema: BigIntCodec, value: posting.credit }),
  })),
  invoiceJournal,
  periodJournal,
  movementJournal,
  batchJournal,
  payslipJournal,
  vatPostings,
});

export const encodeAccountLedgerPostingResponse = (
  posting: Reports["Ledger"]["AccountLedger"]["Result"][number],
) => ({
  ...posting,
  validOn: encodeWithCodecs({ schema: DateCodec, value: posting.validOn }),
  debit: encodeWithCodecs({ schema: BigIntCodec, value: posting.debit }),
  credit: encodeWithCodecs({ schema: BigIntCodec, value: posting.credit }),
  baseDebit: encodeWithCodecs({ schema: BigIntCodec, value: posting.baseDebit }),
  baseCredit: encodeWithCodecs({ schema: BigIntCodec, value: posting.baseCredit }),
  balance: encodeWithCodecs({ schema: BigIntCodec, value: posting.balance }),
});

export const encodeAccountLedgerResponse = ({
  postings,
  totals,
  pagination,
}: Reports["Ledger"]["AccountLedger"]["Report"]) => ({
  postings: postings.map(encodeAccountLedgerPostingResponse),
  totals: {
    baseDebit: encodeWithCodecs({ schema: BigIntCodec, value: totals.baseDebit }),
    baseCredit: encodeWithCodecs({ schema: BigIntCodec, value: totals.baseCredit }),
    balance: nonNullish(totals.balance)
      ? encodeWithCodecs({ schema: BigIntCodec, value: totals.balance })
      : null,
  },
  pagination,
});

export const encodePreviewStatementsResponse = ({
  statements,
}: Services["Banking"]["PreviewStatements"]["Result"]) => ({
  statements: statements.map((statement) => {
    const encoded = {
      bankStatementId: statement.bankStatementId,
      currency: statement.currency,
      startOn: encodeWithCodecs({ schema: DateCodec, value: statement.startOn }),
      endOn: encodeWithCodecs({ schema: DateCodec, value: statement.endOn }),
      openingBalance: encodeWithCodecs({ schema: BigIntCodec, value: statement.openingBalance }),
      closingBalance: encodeWithCodecs({ schema: BigIntCodec, value: statement.closingBalance }),
    };

    if (statement.type === "already_imported") {
      return { ...encoded, type: statement.type };
    }

    const { movements } = statement;

    return {
      ...encoded,
      type: statement.type,
      movements: {
        ...movements,
        amounts: {
          received: encodeWithCodecs({ schema: BigIntCodec, value: movements.amounts.received }),
          paid: encodeWithCodecs({ schema: BigIntCodec, value: movements.amounts.paid }),
        },
        firstBookedOn: nonNullish(movements.firstBookedOn)
          ? encodeWithCodecs({ schema: DateCodec, value: movements.firstBookedOn })
          : null,
      },
    };
  }),
});
