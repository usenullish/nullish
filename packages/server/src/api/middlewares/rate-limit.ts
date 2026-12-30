import { rateLimiter } from "hono-rate-limiter";
import { every } from "hono/combine";
import { createMiddleware } from "hono/factory";
// eslint-disable-next-line import/extensions
import { CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { assertNonNullish, isNullish, tryCatch } from "@usenullish/nullish-common";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../types/api";
import { errorResponse } from "../_errors";

// Requests per minute and per user (whether through a session or api-key)
export const RATE_LIMITS = {
  api: 300,
  pdfGenerate: 10,
  payslipsDraft: 10,
  payslipsIssue: 10,
  payslipsPay: 10,
  salaryCertificatesIssue: 10,
  statementsImport: 5,
  statementsPreview: 10,
  datasetsUpload: 10,
  migrationsRun: 5,
  exportsGenerate: 1,
  apiKeysCreate: 5,
} as const;

// Requests per day and per user
export const DAILY_RATE_LIMITS = {
  invitationsCreate: 10,
} as const;

export const MCP_RATE_LIMITS = {
  generate_organization_export: RATE_LIMITS.exportsGenerate,
  generate_invoice_pdf: RATE_LIMITS.pdfGenerate,
  generate_payslips_pdf: RATE_LIMITS.pdfGenerate,
  generate_salary_certificates_pdf: RATE_LIMITS.pdfGenerate,
  generate_payslips: RATE_LIMITS.payslipsDraft,
  add_missing_payslips: RATE_LIMITS.payslipsDraft,
  issue_payslips: RATE_LIMITS.payslipsIssue,
  pay_payslips: RATE_LIMITS.payslipsPay,
  issue_salary_certificates: RATE_LIMITS.salaryCertificatesIssue,
} as const;

export const MCP_MAX_BATCH_SIZE = 100;

const WINDOW_MS = 60 * 1000; // Remember a request for a minute
const DAILY_WINDOW_MS = 24 * 60 * WINDOW_MS; // Remember a request for a day

// Limits the requests of a user, whether authenticated by a session or an API key, so that adding
// API keys does not raise the budget - i.e. whenever a user calls with a session or with any of their api-key.
// Each API key is also limited on its own beforehand, when
// better-auth verifies it (API_KEY_CONFIG.rateLimit).
// Requests without a caller (auth routes, health, docs) are left out, and every request in
// development, which the E2E tests run in and where they would exceed the limit.
export const userRateLimitMiddleware = ({
  limit,
  windowMs = WINDOW_MS,
}: {
  limit: number;
  windowMs?: number;
}) =>
  rateLimiter<ApiEnv>({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    skip: (context) => process.env.NODE_ENV === "development" || isNullish(context.var.caller),
    keyGenerator: (context) => {
      assertNonNullish(context.var.caller);
      return context.var.caller.userId;
    },
    handler: (context) =>
      errorResponse({
        context,
        error: "Too many requests. Try again later.",
        code: ErrorCode.LIMITED,
        status: 429,
      }),
  });

export const userDailyRateLimitMiddleware = ({ limit }: { limit: number }) =>
  userRateLimitMiddleware({ limit, windowMs: DAILY_WINDOW_MS });

export const mcpRateLimitMiddleware = () => {
  const limiters = new Map(
    Object.entries(MCP_RATE_LIMITS).map(([tool, limit]) => [
      tool,
      userRateLimitMiddleware({ limit }),
    ]),
  );

  return createMiddleware<ApiEnv>(async (context, next) => {
    const body = await tryCatch(async () => await context.req.json<unknown>());

    if (body.status === "error") {
      await next();
      return;
    }

    // @see https://github.com/honojs/middleware/issues/2471
    if (Array.isArray(body.result) && body.result.length > MCP_MAX_BATCH_SIZE) {
      return errorResponse({
        context,
        error: `A request cannot contain more than ${MCP_MAX_BATCH_SIZE} messages.`,
        code: ErrorCode.VALIDATION,
        status: 400,
      });
    }

    // A request can contain several tool calls
    const toolLimiters = [body.result].flat().flatMap((message) => {
      const { success, data } = CallToolRequestSchema.safeParse(message);
      return success ? (limiters.get(data.params.name) ?? []) : [];
    });

    return await every(...toolLimiters)(context, next);
  });
};
