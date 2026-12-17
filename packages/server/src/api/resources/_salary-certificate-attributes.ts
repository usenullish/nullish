import { DbSalaryCertificateAttributes } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineUpdateHandler } from "../handlers/root/update";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineGetByIdRoute, definePatchRoute } from "./_factories/crud-route-config";

type SelectSalaryCertificateAttributes =
  Records["Payroll"]["SalaryCertificateAttributes"]["Select"];

const rootRoute = {
  spec: { tag: "Payroll" },
  path: "/payroll/salary-certificate-attributes",
} as const;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.SalaryCertificateAttributes.GetSalaryCertificateAttributesResponseSchema,
    },
    description: "Get the attributes of a salary certificate",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema: ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesResponseSchema,
    },
    description: "Update the attributes of a draft salary certificate",
  },
});

type UpdateRoute = typeof updateRoute;

@ResourceProvider
export class SalaryCertificateAttributesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): SalaryCertificateAttributesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getByIdRoute, handler: this.#getById });
    this.registerRoute({ route: updateRoute, handler: this.#update });
  }

  readonly #encode = (attributes: SelectSalaryCertificateAttributes) =>
    encodeWithCodecs({
      schema: ApiSchema.SalaryCertificateAttributes.SalaryCertificateAttributesResponseSchema,
      value: attributes,
    });

  readonly #getById = defineGetByIdHandler<GetByIdRoute, SelectSalaryCertificateAttributes>({
    store: (args) => DbSalaryCertificateAttributes.create(args),
    resourceKey: "attributes",
    build: ({ result: attributes }) => ({
      attributes: nonNullish(attributes) ? this.#encode(attributes) : attributes,
    }),
  });

  readonly #update = defineUpdateHandler<
    UpdateRoute,
    SelectSalaryCertificateAttributes,
    SelectSalaryCertificateAttributes["id"]
  >({
    store: (args) => DbSalaryCertificateAttributes.create(args),
    resourceKey: "attributes",
    build: ({ result: attributes }) => ({
      attributes: this.#encode(attributes),
    }),
    pKeySchema:
      ApiSchema.SalaryCertificateAttributes.GetSalaryCertificateAttributesRequestSchema.shape.id,
  });
}
