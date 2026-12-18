import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { join } from "node:path";
import { envDbUrl } from "@usenullish/nullish-env";
import { PdfSalaryCertificatesOutput, StoragePath } from "@usenullish/nullish-schema/jobs";
import { Storage } from "@usenullish/nullish-storage";
import { StorageSalaryCertificatesPrintService } from "../../../src/payroll/services/salary-certificates-print.storage";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const DOCUMENT_ID = "55555555-5555-4555-8555-555555555555";

const get = mock();

class TestStorage extends Storage {
  override put = mock();
  override get = get;
  override delete = mock();
}

describe("payroll/services/salary-certificates-print.storage", () => {
  let orgId: string;

  const stream = ({
    userId = TEST_USER_ID,
    output = PdfSalaryCertificatesOutput.Joined,
  }: { userId?: string; output?: PdfSalaryCertificatesOutput } = {}) =>
    StorageSalaryCertificatesPrintService.create({
      db,
      userId,
      organizationId: orgId,
      storage: new TestStorage(),
    }).stream({ documentId: DOCUMENT_ID, output });

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
  });

  beforeEach(() => {
    get.mockReset().mockResolvedValue({ stream: new Blob(["the document"]).stream() });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test.each([
    [PdfSalaryCertificatesOutput.Joined, "pdf"],
    [PdfSalaryCertificatesOutput.Split, "tar.gz"],
  ])("streams the %s certificates from the %s of the organization", async (output, extension) => {
    const result = await stream({ output });

    if (result.status === "error") {
      throw result.err;
    }

    expect(await new Response(result.result.stream).text()).toBe("the document");
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith({
      key: join(StoragePath.SalaryCertificates, orgId, `${DOCUMENT_ID}.${extension}`),
    });
  });

  test("returns an error when the document does not exist", async () => {
    get.mockRejectedValue(new Error("does not exist"));

    const result = await stream();

    expect(result.status).toBe("error");
  });

  test("refuses a user who is not a member of the organization", async () => {
    const result = await stream({ userId: TEST_OTHER_USER_ID });

    expect(result.status).toBe("error");
    expect(get).not.toHaveBeenCalled();
  });
});
