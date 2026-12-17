import {
  DbCollectionSalaryCertificateSummaries,
  DbSalaryCertificateAttributes,
  IssueSalaryCertificateService,
} from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import {
  DESTRUCTIVE_TOOL,
  READ_ONLY_TOOL,
  UPDATE_TOOL,
  McpTools,
  type McpToolsInitArgs,
} from "./_tools";

type SelectSalaryCertificateAttributes =
  Records["Payroll"]["SalaryCertificateAttributes"]["Select"];

export class McpToolsSalaryCertificates extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsSalaryCertificates {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListSalaryCertificateSummaries();
    this.#registerGetSalaryCertificateAttributes();
  }

  override registerWriteTools() {
    this.#registerUpdateSalaryCertificateAttributes();
    this.#registerIssueSalaryCertificate();
  }

  #encodeAttributes = (attributes: SelectSalaryCertificateAttributes) =>
    encodeWithCodecs({
      schema: ApiSchema.SalaryCertificateAttributes.SalaryCertificateAttributesResponseSchema,
      value: attributes,
    });

  #registerListSalaryCertificateSummaries() {
    this.registerTool({
      title: "list_salary_certificate_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the salary certificates (Lohnausweis) of an employee, one per year, with their status (draft or issued) and their attributes: the boxes F, G and 13.1.1 and the texts of the boxes 14 and 15. A draft is created with the first issued payslip of the year.",
      inputSchema: z.strictObject({
        employeeId: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificateSummaries.GetSalaryCertificateSummariesResponseSchema,
      ),
      fn: async ({ employeeId, query }) => {
        const result = await DbCollectionSalaryCertificateSummaries.create({
          ...this._args,
          foreignKeyId: employeeId,
        }).list(query);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema:
              ApiSchema.SalaryCertificateSummaries.GetSalaryCertificateSummariesResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetSalaryCertificateAttributes() {
    this.registerTool({
      title: "get_salary_certificate_attributes",
      annotations: READ_ONLY_TOOL,
      description: "Returns the attributes of a salary certificate by their ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.SalaryCertificateAttributes.GetSalaryCertificateAttributesRequestSchema.shape
          .id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificateAttributes.GetSalaryCertificateAttributesResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbSalaryCertificateAttributes.create(this._args).find({ pKey: id });

        return this.mapResult(result, (attributes) => ({
          attributes: nonNullish(attributes) ? this.#encodeAttributes(attributes) : attributes,
        }));
      },
    });
  }

  #registerUpdateSalaryCertificateAttributes() {
    this.registerTool({
      title: "update_salary_certificate_attributes",
      annotations: UPDATE_TOOL,
      description:
        "Updates the attributes of a draft salary certificate: the markers free_transport (F), canteen_meals for canteen meals or lunch checks (G) and standard_expenses for the standard expenses approved by the canton (cross in front of 13.1.1), the other benefits (14) and the remarks (15). The markers replace the current ones. Refused once the certificate is issued. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.SalaryCertificateAttributes.GetSalaryCertificateAttributesRequestSchema.shape
          .id,
        values:
          ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbSalaryCertificateAttributes.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (attributes) => ({
          attributes: this.#encodeAttributes(attributes),
        }));
      },
    });
  }

  #registerIssueSalaryCertificate() {
    this.registerTool({
      title: "issue_salary_certificate",
      annotations: DESTRUCTIVE_TOOL,
      description:
        "Issues a draft salary certificate, i.e. the final one handed out to the employee. Refused without the social insurance number of the employee, while they have draft payslips in the year, or before they are paid up to the end of the year or their exit. Once issued, the certificate and its attributes cannot change and no payslip can be added to its year for the employee. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        salaryCertificateId:
          ApiSchema.SalaryCertificateSummaries.SalaryCertificateResponseSchema.shape.id,
        values: ApiSchema.SalaryCertificatesIssue.IssueSalaryCertificateRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificatesIssue.IssueSalaryCertificateResponseSchema,
      ),
      fn: async ({ salaryCertificateId, values }) => {
        const result = await IssueSalaryCertificateService.create({
          ...this._args,
          salaryCertificateId,
        }).issue({ values });

        return this.mapResult(result, (certificate) => ({
          certificate: encodeWithCodecs({
            schema: ApiSchema.SalaryCertificateSummaries.SalaryCertificateResponseSchema,
            value: certificate,
          }),
        }));
      },
    });
  }
}
