import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  type Mock,
  spyOn,
  test,
} from "bun:test";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import {
  createClient,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../engine/tests/_test-utils";
import { startEvents, type StartedEvents } from "../src";

describe("startEvents", () => {
  let db: DbInstance;
  let organizationId: string;
  let consoleError: Mock<typeof console.error>;

  const start = async (): Promise<StartedEvents> => {
    const started = await startEvents({ db });

    if (started.status === "error") {
      throw started.err;
    }

    return started.result;
  };

  const openStream = async ({ events }: Pick<StartedEvents, "events">) => {
    const joined = await events.organizations.join({
      channel: organizationId,
      userId: TEST_USER_ID,
    });

    if (joined.status === "error") {
      throw joined.err;
    }

    return joined.result.stream({ signal: new AbortController().signal });
  };

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    db = opened.result;

    await resetDb(db.connection);
    await seedUsers(db.connection);

    organizationId = await createOrganization(db.connection, TEST_USER_ID);
  });

  beforeEach(() => {
    consoleError = spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  afterAll(async () => {
    await resetDb(db.connection);
    await db.close();
  });

  test("starts the events of the organizations", async () => {
    const { events, close } = await start();
    const changed = (await openStream({ events })).next();

    await createClient(db.connection, organizationId);

    expect(await changed).toEqual({
      done: false,
      value: { type: "clients.changed", streamId: null },
    });

    await close();
    expect(consoleError).not.toHaveBeenCalled();
  });

  test("ends the open streams when closed", async () => {
    const { events, close } = await start();
    const open = (await openStream({ events })).next();

    await close();

    expect(await open).toEqual({ done: true, value: undefined });
    expect(consoleError).not.toHaveBeenCalled();
  });

  test("returns an error Result when the database cannot be listened to", async () => {
    const err = new Error("Cannot listen");
    const listen = spyOn(db, "listen").mockRejectedValue(err);

    try {
      expect(await startEvents({ db })).toEqual({ status: "error", err });
    } finally {
      listen.mockRestore();
    }
  });

  test("logs the error when the events cannot be closed", async () => {
    const { events, close } = await start();
    const err = new Error("Cannot close");
    const closeOrganizations = spyOn(events.organizations, "close").mockRejectedValue(err);

    try {
      await close();

      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(consoleError).toHaveBeenCalledWith("Cannot close the events:", err);
    } finally {
      closeOrganizations.mockRestore();
      await close();
    }
  });
});
