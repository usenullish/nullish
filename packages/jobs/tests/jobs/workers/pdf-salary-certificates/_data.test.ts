import { beforeAll, describe, expect, test } from "bun:test";
import { type I18nLexicon, loadLexiconLanguage } from "@usenullish/nullish-assets/i18n";
import {
  CivilStatus,
  CurrencyType,
  DefaultTemplateLanguage,
  LegalForm,
  LegalSex,
  SalaryCertificateBox,
  SalaryCertificateMarker,
  SalaryCertificateStatus,
} from "@usenullish/nullish-schema/db";
import {
  buildSalaryCertificatesTemplateData,
  type PrintableSalaryCertificate,
} from "../../../../src/jobs/workers/pdf-salary-certificates/_data";

type Box = PrintableSalaryCertificate["boxes"][number];
type Attributes = NonNullable<PrintableSalaryCertificate["attributes"]>;

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const EMPLOYEE_ID = "22222222-2222-4222-8222-222222222222";
const CERTIFICATE_ID = "33333333-3333-4333-8333-333333333333";
const ATTRIBUTES_ID = "44444444-4444-4444-8444-444444444444";

const audit = {
  createdAt: new Date(Date.UTC(2026, 11, 1)),
  updatedAt: new Date(Date.UTC(2027, 0, 15)),
  version: 1,
};

const organization = {
  id: ORGANIZATION_ID,
  name: "Acme Inc.",
  legalForm: LegalForm.LLC,
  careOf: null,
  address: "1 Main Street",
  buildingNumber: null,
  postalCode: "10001",
  city: "New York",
  country: "US",
  email: "hello@acme.test",
  phone: "+12125550100",
  website: "https://acme.test",
  language: "en",
  deletedAt: null,
  ...audit,
};

const contact = { firstName: "Petra", lastName: "Meier", phone: "+41440000000" };

const currency = { code: "CHF", type: CurrencyType.FIAT, decimals: 2, ...audit };

const employee = {
  id: EMPLOYEE_ID,
  organizationId: ORGANIZATION_ID,
  number: 1,
  socialInsuranceNumber: "756.1234.5678.97",
  lastName: "Muster",
  firstName: "Anne",
  legalSex: LegalSex.FEMALE,
  bornOn: new Date(Date.UTC(1990, 4, 31)),
  nationality: "CH",
  civilStatus: CivilStatus.SINGLE,
  civilStatusOn: null,
  residenceCategory: null,
  withholdingTaxCode: null,
  careOf: null,
  address: "Bahnhofstrasse 1",
  buildingNumber: null,
  postalCode: "8001",
  city: "Zürich",
  country: "CH",
  language: "de",
  email: null,
  phone: null,
  ...audit,
} as const;

const certificate = {
  id: CERTIFICATE_ID,
  organizationId: ORGANIZATION_ID,
  employeeId: EMPLOYEE_ID,
  year: 2026,
  status: SalaryCertificateStatus.ISSUED,
  ...audit,
};

const toAttributes = (values: Partial<Attributes> = {}): Attributes => ({
  id: ATTRIBUTES_ID,
  organizationId: ORGANIZATION_ID,
  salaryCertificateId: CERTIFICATE_ID,
  markers: [],
  otherBenefits: null,
  remarks: null,
  ...audit,
  ...values,
});

const toBox = ({
  box,
  amount = 100_000n,
  wageTypes = [],
}: Pick<Box, "box"> & Partial<Pick<Box, "amount" | "wageTypes">>): Box => ({
  salaryCertificateId: CERTIFICATE_ID,
  organizationId: ORGANIZATION_ID,
  box,
  amount,
  wageTypes,
});

describe("buildSalaryCertificatesTemplateData", () => {
  let lexicon: I18nLexicon;

  beforeAll(async () => {
    lexicon = await loadLexiconLanguage({ lang: "en" });
  });

  const printable = (
    values: Partial<PrintableSalaryCertificate> = {},
  ): PrintableSalaryCertificate => ({
    certificate,
    attributes: null,
    employee,
    entryExit: {
      employeeId: EMPLOYEE_ID,
      entryOn: new Date(Date.UTC(2026, 2, 1)),
      exitOn: new Date(Date.UTC(2026, 11, 31)),
    },
    boxes: [],
    ...values,
  });

  const build = (args: Partial<Parameters<typeof buildSalaryCertificatesTemplateData>[0]> = {}) =>
    buildSalaryCertificatesTemplateData({
      language: DefaultTemplateLanguage.EN,
      organization,
      contact,
      currency,
      lexicon,
      certificates: [printable()],
      ...args,
    });

  const buildCertificate = (values: Partial<PrintableSalaryCertificate> = {}) => {
    const {
      nullish: {
        certificates: [first],
      },
    } = build({ certificates: [printable(values)] });

    if (first === undefined) {
      throw new Error("Expected a certificate");
    }

    return first;
  };

  describe("organization", () => {
    test("returns the organization with the name of its country", () => {
      expect(build().nullish.organization).toEqual({
        name: "Acme Inc.",
        careOf: null,
        address: "1 Main Street",
        buildingNumber: null,
        postalCode: "10001",
        city: "New York",
        country: { code: "US", name: "United States" },
      });
    });

    test("returns no country without one", () => {
      const { nullish } = build({ organization: { ...organization, country: null } });

      expect(nullish.organization.country).toBeNull();
    });
  });

  describe("contact", () => {
    test("returns the name and the phone of the contact", () => {
      expect(build().nullish.contact).toEqual({
        firstName: "Petra",
        lastName: "Meier",
        phone: "+41440000000",
      });
    });
  });

  describe("certificate", () => {
    test("returns the employee", () => {
      expect(buildCertificate().employee).toEqual({
        firstName: "Anne",
        lastName: "Muster",
        socialInsuranceNumber: "756.1234.5678.97",
        careOf: null,
        address: "Bahnhofstrasse 1",
        buildingNumber: null,
        postalCode: "8001",
        city: "Zürich",
        country: { code: "CH", name: "Switzerland" },
        bornOn: "05/31/1990",
      });
    });

    test("returns the year, the entry, the exit and the issue date", () => {
      expect(buildCertificate()).toMatchObject({
        year: 2026,
        startOn: "03/01/2026",
        endOn: "12/31/2026",
        issuedOn: "01/15/2027",
      });
    });

    test.each([SalaryCertificateStatus.DRAFT, SalaryCertificateStatus.ISSUED])(
      "returns the status %s",
      (status) => {
        expect(buildCertificate({ certificate: { ...certificate, status } }).status).toBe(status);
      },
    );

    test("returns the certificates in their order", () => {
      const { nullish } = build({
        certificates: [
          printable(),
          printable({ employee: { ...employee, firstName: "Hans", number: 2 } }),
        ],
      });

      expect(nullish.certificates.map(({ employee: { firstName } }) => firstName)).toEqual([
        "Anne",
        "Hans",
      ]);
    });

    test("throws without certificate", () => {
      expect(() => build({ certificates: [] })).toThrow();
    });
  });

  describe("attributes", () => {
    test("marks nothing and leaves the texts empty without attributes", () => {
      expect(buildCertificate()).toMatchObject({
        freeTransport: false,
        canteenMeals: false,
        standardExpenses: false,
        otherBenefits: null,
        remarks: null,
      });
    });

    test("returns the texts", () => {
      const attributes = toAttributes({ otherBenefits: "Staff discount", remarks: "Part-time" });

      expect(buildCertificate({ attributes })).toMatchObject({
        otherBenefits: "Staff discount",
        remarks: "Part-time",
      });
    });

    test.each([
      { marker: SalaryCertificateMarker.FREE_TRANSPORT, key: "freeTransport" },
      { marker: SalaryCertificateMarker.CANTEEN_MEALS, key: "canteenMeals" },
      { marker: SalaryCertificateMarker.STANDARD_EXPENSES, key: "standardExpenses" },
    ] as const)("marks only $key", ({ marker, key }) => {
      expect(buildCertificate({ attributes: toAttributes({ markers: [marker] }) })).toMatchObject({
        freeTransport: false,
        canteenMeals: false,
        standardExpenses: false,
        [key]: true,
      });
    });
  });

  describe("boxes", () => {
    test("returns every box without an amount as null and the totals as zero", () => {
      const { boxes, grossSalary, netSalary } = buildCertificate();

      expect(Object.keys(boxes).toSorted()).toEqual(Object.values(SalaryCertificateBox).toSorted());
      expect(Object.values(boxes).every((amount) => amount === null)).toBeTrue();
      expect(grossSalary).toBe("0");
      expect(netSalary).toBe("0");
    });

    test.each([
      { amount: 8_449_949n, expected: "84,499" },
      { amount: 8_449_950n, expected: "84,500" },
      { amount: 8_450_000n, expected: "84,500" },
      { amount: -149n, expected: "-1" },
      { amount: -150n, expected: "-2" },
    ])("rounds $amount to $expected", ({ amount, expected }) => {
      const { boxes } = buildCertificate({
        boxes: [toBox({ box: SalaryCertificateBox.BOX_1, amount })],
      });

      expect(boxes[SalaryCertificateBox.BOX_1]).toBe(expected);
    });

    test("rounds with the decimals of the currency", () => {
      const { nullish } = build({
        currency: { ...currency, code: "JPY", decimals: 0 },
        certificates: [
          printable({ boxes: [toBox({ box: SalaryCertificateBox.BOX_1, amount: 84_500n })] }),
        ],
      });

      expect(nullish.certificates[0]?.boxes[SalaryCertificateBox.BOX_1]).toBe("84,500");
    });

    test.each([
      SalaryCertificateBox.BOX_9,
      SalaryCertificateBox.BOX_10_1,
      SalaryCertificateBox.BOX_10_2,
      SalaryCertificateBox.BOX_12,
    ])("returns the deduction of box %s as a positive amount", (box) => {
      const { boxes } = buildCertificate({ boxes: [toBox({ box, amount: -540_000n })] });

      expect(boxes[box]).toBe("5,400");
    });

    test("sums the boxes 1 to 7 in the gross salary", () => {
      const { grossSalary } = buildCertificate({
        boxes: Object.values(SalaryCertificateBox)
          .filter((box) => Number.parseInt(box) <= 7)
          .map((box) => toBox({ box })),
      });

      expect(grossSalary).toBe("9,000");
    });

    test("subtracts the boxes 9 and 10 from the gross salary in the net salary", () => {
      const { grossSalary, netSalary } = buildCertificate({
        boxes: [
          toBox({ box: SalaryCertificateBox.BOX_1, amount: 8_000_000n }),
          toBox({ box: SalaryCertificateBox.BOX_9, amount: -500_000n }),
          toBox({ box: SalaryCertificateBox.BOX_10_1, amount: -300_000n }),
          toBox({ box: SalaryCertificateBox.BOX_10_2, amount: -100_000n }),
        ],
      });

      expect(grossSalary).toBe("80,000");
      expect(netSalary).toBe("71,000");
    });

    test("leaves the withholding tax, the expenses and the education out of the totals", () => {
      const { grossSalary, netSalary } = buildCertificate({
        boxes: [
          toBox({ box: SalaryCertificateBox.BOX_1, amount: 8_000_000n }),
          toBox({ box: SalaryCertificateBox.BOX_12, amount: -400_000n }),
          toBox({ box: SalaryCertificateBox.BOX_13_1_1, amount: 100_000n }),
          toBox({ box: SalaryCertificateBox.BOX_13_2_3, amount: 100_000n }),
          toBox({ box: SalaryCertificateBox.BOX_13_3, amount: 100_000n }),
        ],
      });

      expect(grossSalary).toBe("80,000");
      expect(netSalary).toBe("80,000");
    });

    test("sums the rounded boxes so that the totals match the form", () => {
      const { boxes, grossSalary } = buildCertificate({
        boxes: [
          toBox({ box: SalaryCertificateBox.BOX_1, amount: 100_050n }),
          toBox({ box: SalaryCertificateBox.BOX_3, amount: 100_050n }),
        ],
      });

      expect(boxes[SalaryCertificateBox.BOX_1]).toBe("1,001");
      expect(boxes[SalaryCertificateBox.BOX_3]).toBe("1,001");
      expect(grossSalary).toBe("2,002");
    });
  });

  describe("kinds", () => {
    const buildKind = (wageTypes: Box["wageTypes"]) =>
      buildCertificate({ boxes: [toBox({ box: SalaryCertificateBox.BOX_3, wageTypes })] }).kinds[
        SalaryCertificateBox.BOX_3
      ];

    test("returns only the boxes stating a kind, null without an amount", () => {
      expect(buildCertificate().kinds).toEqual({
        [SalaryCertificateBox.BOX_2_3]: null,
        [SalaryCertificateBox.BOX_3]: null,
        [SalaryCertificateBox.BOX_4]: null,
        [SalaryCertificateBox.BOX_7]: null,
        [SalaryCertificateBox.BOX_13_1_2]: null,
        [SalaryCertificateBox.BOX_13_2_3]: null,
      });
    });

    test("returns the name given to a wage type", () => {
      expect(buildKind([{ code: "1210", name: "Year-end bonus" }])).toBe("Year-end bonus");
    });

    test("returns the translated name of a default wage type without one", () => {
      expect(buildKind([{ code: "1210", name: null }])).toBe("Bonus");
    });

    test("returns the translated name in the language of the document", async () => {
      const german = await loadLexiconLanguage({ lang: "de" });

      const { nullish } = build({
        language: DefaultTemplateLanguage.DE,
        lexicon: german,
        certificates: [
          printable({
            boxes: [
              toBox({
                box: SalaryCertificateBox.BOX_3,
                wageTypes: [{ code: "1210", name: null }],
              }),
            ],
          }),
        ],
      });

      expect(nullish.certificates[0]?.kinds[SalaryCertificateBox.BOX_3]).toBe("Bonuszahlung");
    });

    test("returns the code of a wage type without any name", () => {
      expect(buildKind([{ code: "custom", name: null }])).toBe("custom");
    });

    test("joins the names sorted by code", () => {
      expect(
        buildKind([
          { code: "1230", name: "Anniversary gift" },
          { code: "1210", name: null },
        ]),
      ).toBe("Bonus, Anniversary gift");
    });

    test("returns a name shared by several wage types once", () => {
      expect(
        buildKind([
          { code: "1210", name: null },
          { code: "1211", name: "Bonus" },
        ]),
      ).toBe("Bonus");
    });
  });
});
