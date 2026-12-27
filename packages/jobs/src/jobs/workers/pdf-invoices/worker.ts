import type { Jobs } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { assertNonNullish, isNullish, nonNullish } from "@usenullish/nullish-common";
import { InvoiceStatus } from "@usenullish/nullish-schema/db";
import { withDbContext } from "../../../_db";
import { buildQrBill } from "./_helpers/qr-bill";
import { buildInvoiceTemplateData } from "./_data";
import { PDF_INVOICES_TEMPLATES, type InvoiceTemplateData } from "@usenullish/nullish-templates";
import {
  DbClients,
  DbCollectionLineSummaries,
  DbInvoiceSummaries,
} from "@usenullish/nullish-engine/billing";
import {
  DbBankRelations,
  DbCollectionVatSettings,
  DbCurrencies,
  DbOrganizations,
  DbVatRates,
} from "@usenullish/nullish-engine/core";
import { PdfTemplate } from "../_services/pdf-template";

type Html = Records["Core"]["TemplateContents"]["Select"]["html"];

export class PdfInvoicesWorker {
  readonly #userId: Jobs["PdfInvoices"]["Payload"]["userId"];
  readonly #invoiceId: Jobs["PdfInvoices"]["Payload"]["invoiceId"];
  readonly #template: Jobs["PdfInvoices"]["Template"];
  readonly #bankRelationId: Jobs["PdfInvoices"]["Payload"]["bankRelationId"];

  private constructor({
    payload: { userId, invoiceId, template, bankRelationId },
  }: {
    payload: Jobs["PdfInvoices"]["Payload"];
  }) {
    this.#userId = userId;
    this.#invoiceId = invoiceId;
    this.#template = template;
    this.#bankRelationId = bankRelationId;
  }

  static create(args: { payload: Jobs["PdfInvoices"]["Payload"] }): PdfInvoicesWorker {
    return new this(args);
  }

  async prepare(): Promise<{ html: Html; data: InvoiceTemplateData }> {
    const result = await withDbContext(async (dbContext) => {
      const summaryResult = await DbInvoiceSummaries.create({
        userId: this.#userId,
        db: dbContext.connection,
      }).find({ pKey: this.#invoiceId });

      if (summaryResult.status === "error") {
        return summaryResult;
      }

      const { result: summary } = summaryResult;

      assertNonNullish(
        summary,
        `Unexpected error while preparing PDF: Invoice (ID ${this.#invoiceId}) not found.`,
      );

      const { invoice, amounts } = summary;

      const templateResult = await PdfTemplate.create({
        dbContext,
        userId: this.#userId,
      }).load({
        template: this.#template,
        organizationId: invoice.organizationId,
        defaultTemplates: PDF_INVOICES_TEMPLATES,
      });

      if (templateResult.status === "error") {
        return templateResult;
      }

      const organizationResult = await DbOrganizations.create({
        userId: this.#userId,
        db: dbContext.connection,
      }).find({ pKey: invoice.organizationId });

      if (organizationResult.status === "error") {
        return organizationResult;
      }

      const clientResult = await DbClients.create({
        userId: this.#userId,
        db: dbContext.connection,
      }).find({ pKey: invoice.clientId });

      if (clientResult.status === "error") {
        return clientResult;
      }

      const currencyResult = await DbCurrencies.create({
        userId: this.#userId,
        db: dbContext.connection,
      }).find({ pKey: invoice.currency });

      if (currencyResult.status === "error") {
        return currencyResult;
      }

      const bankRelationResult = isNullish(this.#bankRelationId)
        ? { status: "success" as const, result: undefined }
        : await DbBankRelations.create({
            userId: this.#userId,
            db: dbContext.connection,
          }).find({ pKey: this.#bankRelationId });

      if (bankRelationResult.status === "error") {
        return bankRelationResult;
      }

      const linesResult = await DbCollectionLineSummaries.create({
        userId: this.#userId,
        db: dbContext.connection,
        foreignKeyId: invoice.id,
      }).listAll();

      if (linesResult.status === "error") {
        return linesResult;
      }

      const vatRateResult = isNullish(invoice.vatRateId)
        ? { status: "success" as const, result: undefined }
        : await DbVatRates.create({
            userId: this.#userId,
            db: dbContext.connection,
          }).find({ pKey: invoice.vatRateId });

      if (vatRateResult.status === "error") {
        return vatRateResult;
      }

      const vatSettingsResult = await DbCollectionVatSettings.create({
        userId: this.#userId,
        db: dbContext.connection,
        foreignKeyId: invoice.organizationId,
      }).list({
        pagination: { limit: 1, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (vatSettingsResult.status === "error") {
        return vatSettingsResult;
      }

      const {
        result: {
          data: [vatSettings],
        },
      } = vatSettingsResult;

      return {
        status: "success" as const,
        result: {
          invoice,
          amounts,
          template: templateResult.result,
          organization: organizationResult.result,
          client: clientResult.result,
          currency: currencyResult.result,
          bankRelation: bankRelationResult.result,
          lines: linesResult.result,
          vatRate: vatRateResult.result,
          vatSettings,
        },
      };
    });

    if (result.status === "error") {
      throw result.err;
    }

    const {
      invoice,
      amounts,
      template: { html, language },
      organization,
      client,
      currency,
      bankRelation,
      lines,
      vatRate,
      vatSettings,
    } = result.result;

    assertNonNullish(
      organization,
      `Unexpected error while preparing PDF: Organization (ID ${invoice.organizationId}) not found.`,
    );
    assertNonNullish(
      client,
      `Unexpected error while preparing PDF: Client (ID ${invoice.clientId}) not found.`,
    );
    assertNonNullish(
      currency,
      `Unexpected error while preparing PDF: Currency (code ${invoice.currency}) not found.`,
    );

    if (nonNullish(invoice.vatRateId)) {
      assertNonNullish(
        vatRate,
        `Unexpected error while preparing PDF: VAT rate (ID ${invoice.vatRateId}) not found.`,
      );
    }

    if (nonNullish(this.#bankRelationId)) {
      assertNonNullish(
        bankRelation,
        `Unexpected error while preparing PDF: Bank relation (ID ${this.#bankRelationId}) not found.`,
      );

      if (bankRelation.organizationId !== invoice.organizationId) {
        throw new Error(
          `Unexpected error while preparing PDF: Bank relation (ID ${this.#bankRelationId}) does not belong to the organization of invoice (ID ${this.#invoiceId}).`,
        );
      }
    }

    // We do not print QR-bill if the user does not pick a bank relation or if the invoice is a DRAFT.
    // The reason for the latter is the payment reference being set when the invoice is opened.
    const qrBill =
      isNullish(bankRelation) || invoice.status === InvoiceStatus.DRAFT
        ? null
        : buildQrBill({
            language,
            invoice,
            organization,
            client,
            bankRelation,
            currency,
            total: amounts.totals.total,
          });

    const templateData = buildInvoiceTemplateData({
      language,
      invoice,
      amounts,
      organization,
      client,
      bankRelation,
      currency,
      lines,
      vatRate,
      vatSettings,
      qrBill: qrBill?.svg,
    });

    return {
      html,
      data: templateData,
    };
  }
}
