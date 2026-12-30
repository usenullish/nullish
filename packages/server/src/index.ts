import { openDb } from "@usenullish/nullish-db";
import { defineApi } from "./api";
import { startEvents } from "@usenullish/nullish-events";
import { startJobs } from "@usenullish/nullish-jobs";
import { FsStorageProvider } from "@usenullish/nullish-storage/fs";
import { createMailProvider } from "@usenullish/nullish-mail";
import { createPaymentProvider } from "@usenullish/nullish-payments";
import { envMailEnabled, envPaymentsEnabled } from "@usenullish/nullish-env";
import type { Nullable, Result } from "@usenullish/nullish-common";
import type { SendMail } from "@usenullish/nullish-schema/mail";
import type { ProcessPayments } from "@usenullish/nullish-schema/payments";
import { version } from "../../../package.json";

// https://zod.dev/blog/zod-4-5#zcompile
import "zod/compile";

// 1. Open DB

const dbResult = await openDb();

if (dbResult.status === "error") {
  console.error("Cannot open DB:", dbResult.err);
  process.exit(1);
}

const { result: db } = dbResult;

// 2. Create mail provider

const mailResult: Result<Nullable<SendMail>> = envMailEnabled()
  ? createMailProvider()
  : { status: "success", result: null }; // No mail configured, no mail provider

if (mailResult.status === "error") {
  console.error("Cannot create the mail provider:", mailResult.err);
  process.exit(1);
}

const { result: mail } = mailResult;

// 3. Init the jobs

const jobsResult = await startJobs();

if (jobsResult.status === "error") {
  console.error("Cannot start the jobs:", jobsResult.err);
  process.exit(1);
}

const {
  result: { triggered: triggeredJobs, close: closeJobs },
} = jobsResult;

// 4. Create the payment provider

const paymentsResult: Result<Nullable<ProcessPayments>> = envPaymentsEnabled()
  ? createPaymentProvider()
  : { status: "success", result: null };

if (paymentsResult.status === "error") {
  console.error("Cannot create the payment provider:", paymentsResult.err);
  process.exit(1);
}

const { result: payments } = paymentsResult;

// 5. Start the events

const eventsResult = await startEvents({ db });

if (eventsResult.status === "error") {
  console.error("Cannot start the events:", eventsResult.err);
  process.exit(1);
}

const {
  result: { events, close: closeEvents },
} = eventsResult;

// 6. Define API and serve

const { fetch: apiFetch } = defineApi({
  db,
  jobs: triggeredJobs,
  storage: FsStorageProvider.create(),
  mail,
  payments,
  events,
});

const apiServer = Bun.serve({
  port: 3000,
  maxRequestBodySize: 4 * 1024 * 1024, // 4Mb. Bun default is 128Mb
  fetch: apiFetch,
  hostname: process.env.NODE_ENV === "development" ? "127.0.0.1" : "0.0.0.0",
});

// Stop services and close connections

const close = async () => {
  try {
    await closeEvents();
    await apiServer.stop();
  } finally {
    // We always close the job queue and DB no matter what
    await closeJobs();
    await db.close();
  }
};

process.on("SIGINT", close);
process.on("SIGTERM", close);

console.log(`nullish v${version} running on http://localhost:${apiServer.port}`);
