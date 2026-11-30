import type { Tx } from "@usenullish/nullish-db";
import {
  isArrayAtLeastOne,
  isNullish,
  type Nullish,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { InvoiceService, type InvoiceServiceArgs } from "./_invoice";
import { insertInvoice } from "../../_helpers/invoices";
import { insertLines, listLinesByCreation } from "../../_helpers/lines";
import { findClientBillingSetting } from "../../_helpers/client-billing-settings";
import { getBillingSetting } from "../../../core/_helpers/billing-settings";
import { findInvoiceVatRateById } from "../../../core/_helpers/vat";

type Invoice = Records["Billing"]["Invoices"]["Select"];

type InvoiceSettings = Pick<Invoice, "dueOn" | "vatRateId" | "incomeAccountId">;

export class CopyInvoiceService extends InvoiceService {
  private constructor(args: InvoiceServiceArgs) {
    super(args);
  }

  static create(args: InvoiceServiceArgs): CopyInvoiceService {
    return new this(args);
  }

  copy(args: Services["Invoices"]["Copy"]["Args"]): Promise<Result<Invoice>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 0. Validate the arguments
        const { clientId, issueOn } =
          ServicesSchema.InvoicesSchema.CopyInvoiceArgsSchema.parse(args);

        // 1. Load the invoice to copy
        const {
          id: invoiceId,
          organizationId,
          currency,
          exchangeRate,
        } = await this._loadInvoice({ tx, lock: null });

        // 2. Load its lines, if any, a draft can have none
        const lines = await listLinesByCreation({ tx, invoiceId });

        // 3. Prepare the values that depend on the client and the date
        const settings = await this.#prepareSettings({ tx, organizationId, clientId, issueOn });

        // 4. Create the new invoice, a draft
        const invoice = await insertInvoice({
          tx,
          values: { organizationId, clientId, issueOn, currency, exchangeRate, ...settings },
        });

        // 5. Copy the lines
        const copies = lines.map(({ type, description, quantity, unitPrice }) => ({
          type,
          description,
          quantity,
          unitPrice,
        }));

        if (isArrayAtLeastOne(copies)) {
          await insertLines({ tx, invoice, values: copies });
        }

        return invoice;
      });
    });
  }

  async #prepareSettings({
    issueOn,
    ...rest
  }: { tx: Tx } & Pick<
    Invoice,
    "organizationId" | "clientId" | "issueOn"
  >): Promise<InvoiceSettings> {
    const billingSettings = await getBillingSetting(rest);
    const clientBillingSettings = await findClientBillingSetting(rest);

    return {
      dueOn: this.#computeDueOn({
        issueOn,
        days: clientBillingSettings?.paymentTermDays ?? billingSettings.paymentTermDays,
      }),
      vatRateId: await this.#findVatRateId({
        ...rest,
        issueOn,
        vatRateId: clientBillingSettings?.vatRateId ?? billingSettings.vatRateId,
      }),
      incomeAccountId: clientBillingSettings?.incomeAccountId ?? null,
    };
  }

  #computeDueOn({ issueOn, days }: Pick<Invoice, "issueOn"> & { days: number }): Date {
    const dueOn = new Date(issueOn);
    dueOn.setUTCDate(dueOn.getUTCDate() + days);
    return dueOn;
  }

  async #findVatRateId({
    vatRateId,
    issueOn: validOn,
    tx,
    organizationId,
  }: { tx: Tx; vatRateId: Nullish<Invoice["vatRateId"]> } & Pick<
    Invoice,
    "organizationId" | "issueOn"
  >): Promise<Invoice["vatRateId"]> {
    if (isNullish(vatRateId)) {
      return null;
    }

    const rate = await findInvoiceVatRateById({ tx, id: vatRateId, organizationId, validOn });

    return rate?.id ?? null;
  }
}
