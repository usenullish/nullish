import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, ResidenceCategory } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createOrganization,
  employeeValues,
  employees,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("employees", () => {
  let organizationId: string;

  const insertEmployee = (values: Partial<typeof employees.$inferInsert>) =>
    db
      .insert(employees)
      .values({ ...employeeValues(organizationId), ...values })
      .returning();

  const errorOf = (values: Partial<typeof employees.$inferInsert>) =>
    insertEmployee(values).catch((e: unknown) => e);

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
  });

  describe("employees_social_insurance_number_format", () => {
    test("accepts an AHV number", async () => {
      const [row] = await insertEmployee({ socialInsuranceNumber: "756.1234.5678.97" });

      expect(row?.socialInsuranceNumber).toBe("756.1234.5678.97");
    });

    test("accepts an unknown AHV number", async () => {
      const [row] = await insertEmployee({ socialInsuranceNumber: null });

      expect(row?.socialInsuranceNumber).toBeNull();
    });

    test("rejects an AHV number without dots", async () => {
      expect(causeMessage(await errorOf({ socialInsuranceNumber: "7561234567897" }))).toContain(
        "employees_social_insurance_number_format",
      );
    });

    test("rejects an AHV number that does not start with 756", async () => {
      expect(causeMessage(await errorOf({ socialInsuranceNumber: "755.1234.5678.97" }))).toContain(
        "employees_social_insurance_number_format",
      );
    });
  });

  describe("employees_organization_social_insurance_number_uidx", () => {
    test("rejects the same AHV number twice in an organization", async () => {
      await insertEmployee({ socialInsuranceNumber: "756.1234.5678.97" });

      expect(causeMessage(await errorOf({ socialInsuranceNumber: "756.1234.5678.97" }))).toContain(
        "employees_organization_social_insurance_number_uidx",
      );
    });

    test("accepts several employees with an unknown AHV number", async () => {
      await insertEmployee({ socialInsuranceNumber: null });

      const [row] = await insertEmployee({ socialInsuranceNumber: null });

      expect(row?.socialInsuranceNumber).toBeNull();
    });

    test("accepts the same AHV number in another organization", async () => {
      await insertEmployee({ socialInsuranceNumber: "756.1234.5678.97" });
      const otherOrganizationId = await createOrganization(db);

      const [row] = await db
        .insert(employees)
        .values({
          ...employeeValues(otherOrganizationId),
          socialInsuranceNumber: "756.1234.5678.97",
        })
        .returning();

      expect(row?.organizationId).toBe(otherOrganizationId);
    });
  });

  describe("names", () => {
    test("rejects a blank last name", async () => {
      expect(causeMessage(await errorOf({ lastName: "  " }))).toContain(
        "employees_last_name_not_blank",
      );
    });

    test("rejects a blank first name", async () => {
      expect(causeMessage(await errorOf({ firstName: "" }))).toContain(
        "employees_first_name_not_blank",
      );
    });
  });

  describe("employees_nationality_format", () => {
    test("accepts unknown nationality as 11", async () => {
      const [row] = await insertEmployee({
        nationality: "11",
        residenceCategory: ResidenceCategory.OTHERS_NOT_SWISS,
      });

      expect(row?.nationality).toBe("11");
    });

    test("accepts stateless as 22", async () => {
      const [row] = await insertEmployee({
        nationality: "22",
        residenceCategory: ResidenceCategory.OTHERS_NOT_SWISS,
      });

      expect(row?.nationality).toBe("22");
    });

    test("rejects a lowercase country code", async () => {
      expect(
        causeMessage(
          await errorOf({
            nationality: "ch",
            residenceCategory: ResidenceCategory.OTHERS_NOT_SWISS,
          }),
        ),
      ).toContain("employees_nationality_format");
    });

    test("rejects another numeric code", async () => {
      expect(
        causeMessage(
          await errorOf({
            nationality: "33",
            residenceCategory: ResidenceCategory.OTHERS_NOT_SWISS,
          }),
        ),
      ).toContain("employees_nationality_format");
    });
  });

  describe("employees_residence_category_unless_swiss", () => {
    test("accepts a foreign employee with a residence category", async () => {
      const [row] = await insertEmployee({
        nationality: "DE",
        residenceCategory: ResidenceCategory.SETTLED,
      });

      expect(row?.residenceCategory).toBe(ResidenceCategory.SETTLED);
    });

    test("rejects a foreign employee without a residence category", async () => {
      expect(causeMessage(await errorOf({ nationality: "DE" }))).toContain(
        "employees_residence_category_unless_swiss",
      );
    });

    test("rejects a Swiss employee with a residence category", async () => {
      expect(
        causeMessage(await errorOf({ residenceCategory: ResidenceCategory.ANNUAL })),
      ).toContain("employees_residence_category_unless_swiss");
    });
  });

  describe("employees_civil_status_on_unless_single_or_unknown", () => {
    test("accepts a single employee without a date", async () => {
      const [row] = await insertEmployee({ civilStatus: CivilStatus.SINGLE });

      expect(row?.civilStatusOn).toBeNull();
    });

    test("accepts an unknown civil status without a date", async () => {
      const [row] = await insertEmployee({ civilStatus: CivilStatus.UNKNOWN });

      expect(row?.civilStatusOn).toBeNull();
    });

    test("accepts a married employee with a date", async () => {
      const [row] = await insertEmployee({
        civilStatus: CivilStatus.MARRIED,
        civilStatusOn: new Date("2015-06-20"),
      });

      expect(row?.civilStatusOn).toEqual(new Date("2015-06-20"));
    });

    test("rejects a married employee without a date", async () => {
      expect(causeMessage(await errorOf({ civilStatus: CivilStatus.MARRIED }))).toContain(
        "employees_civil_status_on_unless_single_or_unknown",
      );
    });

    test("rejects a single employee with a date", async () => {
      expect(causeMessage(await errorOf({ civilStatusOn: new Date("1990-01-01") }))).toContain(
        "employees_civil_status_on_unless_single_or_unknown",
      );
    });
  });

  describe("employees_civil_status_on_after_born_on", () => {
    test("rejects a civil status that applies before the birth", async () => {
      expect(
        causeMessage(
          await errorOf({
            civilStatus: CivilStatus.MARRIED,
            civilStatusOn: new Date("1989-12-31"),
          }),
        ),
      ).toContain("employees_civil_status_on_after_born_on");
    });
  });

  describe("subdivision", () => {
    test("rejects an employee living in Switzerland without a canton", async () => {
      expect(causeMessage(await errorOf({ subdivision: null }))).toContain(
        "employees_subdivision_in_switzerland",
      );
    });

    test("accepts an employee living abroad without a subdivision", async () => {
      const [row] = await insertEmployee({ country: "FR", subdivision: null });

      expect(row?.subdivision).toBeNull();
    });

    test("accepts a subdivision abroad", async () => {
      const [row] = await insertEmployee({ country: "DE", subdivision: "DE-BW" });

      expect(row?.subdivision).toBe("DE-BW");
    });

    test("rejects a subdivision of another country", async () => {
      expect(causeMessage(await errorOf({ subdivision: "DE-BW" }))).toContain(
        "employees_subdivision_format",
      );
    });

    test("rejects a subdivision without its country", async () => {
      expect(causeMessage(await errorOf({ subdivision: "BE" }))).toContain(
        "employees_subdivision_format",
      );
    });
  });

  describe("employees_language", () => {
    test("accepts an employee without a language", async () => {
      const [row] = await insertEmployee({ language: null });

      expect(row?.language).toBeNull();
    });

    test("rejects a language other than German, French, Italian or English", async () => {
      expect(causeMessage(await errorOf({ language: "es" }))).toContain("employees_language");
    });
  });
});
