import type { DbInstance } from "@usenullish/nullish-db";
import type { Hono } from "hono";
import type { Nullable, Nullish, Option } from "@usenullish/nullish-common";
import type { Auth as AuthSession } from "@usenullish/nullish-auth/server";
import type { Auth as AuthTypes } from "@usenullish/nullish-schema/auth";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import type { EventsReservation } from "@usenullish/nullish-events";
import type { StreamOrganizationEvents } from "@usenullish/nullish-schema/events";
import type { SendMail } from "@usenullish/nullish-schema/mail";
import type { ProcessPayments } from "@usenullish/nullish-schema/payments";
import { Storage } from "@usenullish/nullish-storage";
import type { DbNotification, PostgresDbInstance } from "@usenullish/nullish-schema/db";
import type { LlmMeter } from "@usenullish/nullish-metering";

export type DefineApi = (args: {
  db: DbInstance;
  jobs: TriggerJobs;
  storage: Storage;
  mail: Nullable<SendMail>;
  payments: Nullable<ProcessPayments>;
  events: ApiEnv["Variables"]["workers"]["events"];
}) => {
  fetch: Hono["fetch"];
};

export type ApiCaller =
  | {
      type: "user";
      userId: AuthSession["$Infer"]["Session"]["user"]["id"];
      user: AuthSession["$Infer"]["Session"]["user"];
      session: AuthSession["$Infer"]["Session"]["session"];
      streamId: Option<DbNotification["Core"]["StreamId"]>;
    }
  | {
      type: "api-key";
      userId: AuthSession["$Infer"]["Session"]["user"]["id"];
      permissions: AuthTypes["ApiKeys"]["Permissions"];
      streamId: null;
    };

export type ApiEnv = {
  Variables: {
    db: { connection: PostgresDbInstance };
    workers: {
      jobs: TriggerJobs;
      storage: Storage;
      mail: Nullable<SendMail>;
      payments: Nullable<ProcessPayments>;
      events: { organizations: StreamOrganizationEvents };
    };
    auth: AuthSession;
    caller: Nullish<ApiCaller>;
    usage: Option<
      | {
          type: "events";
          reservation: EventsReservation;
        }
      | {
          type: "llm";
          meter: {
            close: () => Promise<void>;
            record: LlmMeter["record"];
          };
        }
    >;
  };
};
