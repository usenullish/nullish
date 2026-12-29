import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiInvoices } from "~/lib/api/invoices.api";
import type { ApiStreamArgs } from "~/lib/api/_api.browser";
import type { ApiWithInvoiceIdArgs } from "~/lib/api/_invoices";
import { Service } from "./_services";

export class InvoicesService extends Service {
  private constructor() {
    super();
  }

  static create(): InvoicesService {
    return new this();
  }

  submit = async ({
    invoice,
    organizationId,
    streamId,
  }: {
    invoice: Api["Invoices"]["Client"]["CreateInvoiceBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  } & ApiStreamArgs): Promise<Result<Api["Invoices"]["Client"]["CreateInvoiceResponse"]>> => {
    try {
      const result = await ApiInvoices.create({ streamId }).submit({
        body: invoice,
        orgId: organizationId,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  update = async ({
    values: body,
    invoiceId,
    streamId,
  }: {
    values: Api["Invoices"]["Client"]["UpdateInvoiceBody"];
  } & ApiWithInvoiceIdArgs &
    ApiStreamArgs): Promise<Result<Api["Invoices"]["Client"]["UpdateInvoiceResponse"]>> => {
    try {
      const result = await ApiInvoices.create({ streamId }).update({ invoiceId, body });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  open = async ({
    invoiceId,
    streamId,
  }: {
    invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
  } & ApiStreamArgs): Promise<Result<Api["Invoices"]["Client"]["OpenInvoiceResponse"]>> => {
    try {
      const result = await ApiInvoices.create({ streamId }).open({
        invoiceId,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  pay = async ({
    invoiceId,
    payment: body,
    streamId,
  }: {
    invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
    payment: Api["Invoices"]["Client"]["PayInvoiceBody"];
  } & ApiStreamArgs): Promise<Result<Api["Invoices"]["Client"]["PayInvoiceResponse"]>> => {
    try {
      const result = await ApiInvoices.create({ streamId }).pay({
        invoiceId,
        body,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  copy = async ({
    invoiceId,
    args: body,
    streamId,
  }: {
    invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
    args: Api["Invoices"]["Client"]["CopyInvoiceBody"];
  } & ApiStreamArgs): Promise<Result<Api["Invoices"]["Client"]["CopyInvoiceResponse"]>> => {
    try {
      const result = await ApiInvoices.create({ streamId }).copy({
        invoiceId,
        body,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  void = async ({
    invoiceId,
    args: body,
    streamId,
  }: {
    invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
    args: Api["Invoices"]["Client"]["VoidInvoiceBody"];
  } & ApiStreamArgs): Promise<Result<Api["Invoices"]["Client"]["VoidInvoiceResponse"]>> => {
    try {
      const result = await ApiInvoices.create({ streamId }).void({
        invoiceId,
        body,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  writeOff = async ({
    invoiceId,
    args: body,
    streamId,
  }: {
    invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
    args: Api["Invoices"]["Client"]["UncollectibleInvoiceBody"];
  } & ApiStreamArgs): Promise<
    Result<Api["Invoices"]["Client"]["UncollectibleInvoiceResponse"]>
  > => {
    try {
      const result = await ApiInvoices.create({ streamId }).writeOff({
        invoiceId,
        body,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  generatePdf = async ({
    invoiceId,
    args: body,
  }: {
    invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
    args: Api["Invoices"]["Client"]["GeneratePdfInvoiceBody"];
  }): Promise<Result<Api["Invoices"]["Client"]["PdfInvoiceResponse"]>> => {
    try {
      const result = await ApiInvoices.create().generatePdf({
        invoiceId,
        body,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  getPdfJobState = async ({
    invoiceId,
    jobId,
  }: {
    invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
    jobId: Api["Invoices"]["Client"]["PdfInvoiceResponse"]["jobId"];
  }): Promise<Result<Api["Invoices"]["Client"]["PdfInvoiceJobStateResponse"]>> => {
    try {
      const result = await ApiInvoices.create().getPdfJobState({
        invoiceId,
        jobId,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  delete = async ({
    invoiceId,
    streamId,
  }: ApiWithInvoiceIdArgs & ApiStreamArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiInvoices.create({ streamId }).delete({ invoiceId });
    });
  };
}
