import { DbUserContext } from "@usenullish/nullish-db";
import type { Tx } from "@usenullish/nullish-db";
import {
  isArrayAtLeastOne,
  isEmptyString,
  isNullish,
  nonNullish,
  type Nullable,
  type Option,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import {
  BankMovementStatus,
  DbSchema,
  InvoiceStatus,
  PayslipStatus,
  queryArgsSchema,
} from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListArgs, DbListResult } from "../../store";
import { getBankRelation } from "../../core/_helpers/bank-relations";
import { loadInvoiceSummaries } from "../../billing/_helpers/invoice-summaries";
import { listInvoicesByPaymentReferences } from "../../billing/_helpers/invoices";
import { listEmployeeBankRelationsByIbans } from "../../payroll/_helpers/bank-relations";
import { listPayslipsByBankRelations } from "../../payroll/_helpers/payslips";
import { loadPayslipSummaries } from "../../payroll/_helpers/payslip-summaries";
import { listMovements } from "../_helpers/movements";
import { toPaymentReference } from "../_helpers/payment-reference";
import { parseQueryArgs } from "../../_query/helpers";

type MovementSummary = Composites["MovementSummaries"]["Select"];
type FilterMovementSummaries = Composites["MovementSummaries"]["Filter"];
type InvoiceSummary = Composites["InvoiceSummaries"]["Select"];
type PayslipSummary = Composites["PayslipSummaries"]["Select"];
type Suggestion = NonNullable<MovementSummary["suggestion"]>;

type Movement = Records["Banking"]["Movements"]["Select"];
type Invoice = Records["Billing"]["Invoices"]["Select"];
type PaymentReference = NonNullable<Invoice["paymentReference"]>;
type Iban = NonNullable<Movement["counterpartyIban"]>;

interface PayslipCandidate {
  iban: Iban;
  payslipSummary: PayslipSummary;
}

type SelectBankRelations = Records["Core"]["BankRelations"]["Select"];

export class DbCollectionMovementSummaries extends DbUserContext {
  readonly #bankRelationId: SelectBankRelations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Banking.Movements.MovementsSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectBankRelations["id"]>) {
    super(args);

    this.#bankRelationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectBankRelations["id"]>,
  ): DbCollectionMovementSummaries {
    return new this(args);
  }

  list({
    filters,
    pagination,
    sort,
  }: DbListArgs<string, FilterMovementSummaries>): Promise<Result<DbListResult<MovementSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Banking.Movements.MovementsSchema,
        pKey: DbSchema.Banking.Movements.MovementsSchema.id,
      });

      const parsedFilters = isNullish(filters)
        ? undefined
        : CompositesSchema.MovementSummariesSchema.FilterMovementSummariesSchema.parse(filters);

      return await this._withAuth<DbListResult<MovementSummary>>(async (tx) => {
        const movements = await listMovements({
          tx,
          bankRelationId: this.#bankRelationId,
          filters: parsedFilters,
          ...queryArgs,
        });

        const { organizationId } = await getBankRelation({
          tx,
          id: this.#bankRelationId,
        });

        const invoicesByMovement = await this.#loadSuggestedInvoices({
          tx,
          organizationId,
          movements,
        });

        const payslipsByMovement = await this.#loadSuggestedPayslips({
          tx,
          organizationId,
          movements: movements.filter(({ id }) => !invoicesByMovement.has(id)),
        });

        const data = movements.map((movement) =>
          CompositesSchema.MovementSummariesSchema.SelectMovementSummariesSchema.parse({
            movement,
            suggestion: this.#toSuggestion({
              invoiceSummary: invoicesByMovement.get(movement.id),
              payslipSummary: payslipsByMovement.get(movement.id),
            }),
          }),
        );

        return { data };
      });
    });
  }

  async #loadSuggestedInvoices({
    tx,
    organizationId,
    movements,
  }: {
    tx: Tx;
    organizationId: SelectBankRelations["organizationId"];
    movements: Movement[];
  }): Promise<Map<Movement["id"], InvoiceSummary>> {
    const { paymentReferencesByMovement, uniquePaymentReferences } =
      this.#mapSuggestablePaymentReferences({
        movements,
      });

    // If there is not a single payment references we already know there is no suggested invoices
    if (!isArrayAtLeastOne(uniquePaymentReferences)) {
      return new Map();
    }

    const invoices = await this.#loadInvoicesByPaymentReference({
      tx,
      organizationId,
      paymentReferences: uniquePaymentReferences,
    });

    return new Map(
      movements.flatMap(({ id }) => {
        const paymentReference = paymentReferencesByMovement.get(id);

        const invoiceSummary = isNullish(paymentReference)
          ? undefined
          : invoices.get(paymentReference);

        return isNullish(invoiceSummary) ? [] : [[id, invoiceSummary] as const];
      }),
    );
  }

  async #loadInvoicesByPaymentReference({
    tx,
    organizationId,
    paymentReferences,
  }: {
    tx: Tx;
    organizationId: SelectBankRelations["organizationId"];
    paymentReferences: [PaymentReference, ...PaymentReference[]];
  }): Promise<Map<PaymentReference, InvoiceSummary>> {
    const invoices = await listInvoicesByPaymentReferences({
      tx,
      organizationId,
      paymentReferences,
      statuses: [InvoiceStatus.OPEN, InvoiceStatus.PAID],
    });

    if (!isArrayAtLeastOne(invoices)) {
      return new Map();
    }

    const summaries = await loadInvoiceSummaries({
      tx,
      organizationId,
      invoices,
    });

    return new Map(
      summaries.flatMap((summary) =>
        isNullish(summary.invoice.paymentReference)
          ? []
          : [[summary.invoice.paymentReference, summary] as const],
      ),
    );
  }

  #mapSuggestablePaymentReferences({ movements }: { movements: Movement[] }): {
    paymentReferencesByMovement: Map<Movement["id"], PaymentReference>;
    uniquePaymentReferences: PaymentReference[];
  } {
    const paymentReferencesByMovement = new Map(
      movements
        .filter(
          ({ status, amount }) =>
            // Only the movement that have not yet been reconciled and are positive can potentially be
            // reconciled with an invoice. User might call the summary list with the unreconciled filter included.
            status === BankMovementStatus.UNRECONCILED && amount > 0n,
        )
        .flatMap(({ id, creditorReference }) => {
          const paymentReference = isEmptyString(creditorReference)
            ? undefined
            : toPaymentReference({ creditorReference });

          return isNullish(paymentReference) ? [] : [[id, paymentReference] as const];
        }),
    );

    const uniquePaymentReferences = [...new Set(paymentReferencesByMovement.values())];

    return {
      paymentReferencesByMovement,
      uniquePaymentReferences,
    };
  }

  #toSuggestion({
    invoiceSummary,
    payslipSummary,
  }: {
    invoiceSummary: Option<InvoiceSummary>;
    payslipSummary: Option<PayslipSummary>;
  }): Nullable<Suggestion> {
    if (nonNullish(invoiceSummary)) {
      return { type: "invoice", invoiceSummary };
    }

    if (nonNullish(payslipSummary)) {
      return { type: "payslip", payslipSummary };
    }

    return null;
  }

  async #loadSuggestedPayslips({
    tx,
    organizationId,
    movements,
  }: {
    tx: Tx;
    organizationId: SelectBankRelations["organizationId"];
    movements: Movement[];
  }): Promise<Map<Movement["id"], PayslipSummary>> {
    const { ibansByMovement, uniqueIbans } = this.#mapSuggestableIbans({ movements });

    // No movement with a counterparty IBAN, no payslip to look up.
    // e.g. a movement for bank fees
    if (!isArrayAtLeastOne(uniqueIbans)) {
      return new Map();
    }

    const payslipCandidates = await this.#loadPayslipsByIbans({
      tx,
      organizationId,
      ibans: uniqueIbans,
    });

    return this.#matchPayslips({
      movements,
      ibansByMovement,
      payslipCandidates,
    });
  }

  async #loadPayslipsByIbans({
    tx,
    organizationId,
    ibans,
  }: {
    tx: Tx;
    organizationId: SelectBankRelations["organizationId"];
    ibans: [Iban, ...Iban[]];
  }): Promise<PayslipCandidate[]> {
    const employeeBankRelations = await listEmployeeBankRelationsByIbans({
      tx,
      organizationId,
      ibans,
    });

    const bankRelationIds = employeeBankRelations.map(({ id }) => id);

    if (!isArrayAtLeastOne(bankRelationIds)) {
      return [];
    }

    const payslips = await listPayslipsByBankRelations({
      tx,
      organizationId,
      bankRelationIds,
      statuses: [PayslipStatus.ISSUED],
    });

    if (!isArrayAtLeastOne(payslips)) {
      return [];
    }

    const summaries = await loadPayslipSummaries({ tx, payslips });

    const ibansByBankRelation = new Map(employeeBankRelations.map(({ id, iban }) => [id, iban]));

    return summaries.flatMap((payslipSummary) => {
      const { bankRelationId } = payslipSummary.payslip;
      const iban = isNullish(bankRelationId) ? undefined : ibansByBankRelation.get(bankRelationId);

      return isNullish(iban) ? [] : [{ iban, payslipSummary }];
    });
  }

  // A payslip is only suggested when there is no doubt: the movement matches a single payslip, paid to
  // the IBAN of the counterparty for its amount to pay, and no other movement of the page matches it.
  #matchPayslips({
    movements,
    ibansByMovement,
    payslipCandidates,
  }: {
    movements: Movement[];
    ibansByMovement: Map<Movement["id"], Iban>;
    payslipCandidates: PayslipCandidate[];
  }): Map<Movement["id"], PayslipSummary> {
    const matchesByMovement = new Map(
      movements.flatMap((movement) => {
        const iban = ibansByMovement.get(movement.id);

        if (isNullish(iban)) {
          return [];
        }

        const matches = payslipCandidates.filter(
          ({ iban: candidateIban, payslipSummary: { payslip, aggregates } }) =>
            candidateIban === iban &&
            payslip.currency === movement.currency &&
            aggregates.toPayAmount === -movement.amount,
        );

        return [[movement.id, matches] as const];
      }),
    );

    const matchedPayslipIds = [...matchesByMovement.values()].flatMap((matches) =>
      matches.map(({ payslipSummary }) => payslipSummary.payslip.id),
    );

    return new Map(
      [...matchesByMovement.entries()].flatMap(([movementId, matches]) => {
        const [match, ...rest] = matches;

        if (isNullish(match) || rest.length > 0) {
          return [];
        }

        const matchedOnce =
          matchedPayslipIds.filter((id) => id === match.payslipSummary.payslip.id).length === 1;

        return matchedOnce ? [[movementId, match.payslipSummary] as const] : [];
      }),
    );
  }

  #mapSuggestableIbans({ movements }: { movements: Movement[] }): {
    ibansByMovement: Map<Movement["id"], Iban>;
    uniqueIbans: Iban[];
  } {
    const ibansByMovement = new Map(
      movements
        // Only the movement that have not yet been reconciled and are positive can potentially be
        // reconciled with a payslip.
        .filter(({ status, amount }) => status === BankMovementStatus.UNRECONCILED && amount !== 0n)
        .flatMap(({ id, counterpartyIban }) =>
          isEmptyString(counterpartyIban) ? [] : [[id, counterpartyIban] as const],
        ),
    );

    const uniqueIbans = [...new Set(ibansByMovement.values())];

    return {
      ibansByMovement,
      uniqueIbans,
    };
  }
}
