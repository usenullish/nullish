import { beforeAll, describe, expect, test } from "bun:test";
import { type I18nLexicon, loadLexiconLanguage } from "@usenullish/nullish-assets/i18n";
import {
  CivilStatus,
  CurrencyType,
  DefaultTemplateLanguage,
  IndividualContribution,
  LegalForm,
  LegalSex,
  OrganizationContribution,
  PayslipContributionPayer,
  PayslipContributionType,
  PayslipStatus,
  StatutoryContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import {
  buildPayslipsTemplateData,
  type PrintablePayslip,
  type PrintablePayslipLine,
} from "../../../../src/jobs/workers/pdf-payslips/_data";

type Contribution = PrintablePayslip["contributions"][number];

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const EMPLOYEE_ID = "22222222-2222-4222-8222-222222222222";
const PAYSLIP_ID = "33333333-3333-4333-8333-333333333333";
const ID = "44444444-4444-4444-8444-444444444444";

const audit = {
  createdAt: new Date(Date.UTC(2026, 2, 25)),
  updatedAt: new Date(Date.UTC(2026, 2, 25)),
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

const currency = { code: "USD", type: CurrencyType.FIAT, decimals: 2, ...audit };

const payslip = {
  id: PAYSLIP_ID,
  organizationId: ORGANIZATION_ID,
  batchId: ID,
  employmentId: ID,
  positionId: ID,
  bankRelationId: ID,
  startOn: new Date(Date.UTC(2026, 2, 1)),
  endOn: new Date(Date.UTC(2026, 2, 31)),
  status: PayslipStatus.ISSUED,
  currency: "USD",
  exchangeRate: 1,
  ...audit,
};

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

const bankRelation = {
  id: ID,
  organizationId: ORGANIZATION_ID,
  employeeId: EMPLOYEE_ID,
  name: "Salary account",
  iban: "CH9300762011623852957",
  accountHolder: null,
  disabledAt: null,
  ...audit,
};

const toLine = ({
  code = "1000",
  name = null,
  kind = WageTypeKind.EARNING,
  inGrossSalary = true,
  amount = 500_000n,
}: Partial<
  Pick<PrintablePayslipLine["wageType"], "code" | "name" | "kind" | "inGrossSalary"> &
    Pick<PrintablePayslipLine["line"], "amount">
> = {}): PrintablePayslipLine => ({
  line: {
    id: ID,
    organizationId: ORGANIZATION_ID,
    payslipId: PAYSLIP_ID,
    wageTypeId: ID,
    quantity: 1,
    unitPrice: amount,
    amount,
    ...audit,
  },
  wageType: {
    id: ID,
    organizationId: ORGANIZATION_ID,
    code,
    name,
    kind,
    inGrossSalary,
    salaryCertificateBox: null,
    accountId: ID,
    ...audit,
  },
});

const toContribution = (values: Partial<Contribution> = {}): Contribution => ({
  type: PayslipContributionType.STATUTORY,
  id: ID,
  organizationId: ORGANIZATION_ID,
  payslipId: PAYSLIP_ID,
  contribution: StatutoryContribution.SOCIAL_SECURITY,
  payer: PayslipContributionPayer.EMPLOYEE,
  amountMethod: null,
  rate: 5.3,
  base: 500_000n,
  amount: 26_500n,
  ...audit,
  ...values,
});

const pension = toContribution({
  type: PayslipContributionType.INDIVIDUAL,
  contribution: IndividualContribution.OCCUPATIONAL_PENSION,
  rate: null,
  base: null,
  amount: 20_000n,
});

describe("buildPayslipsTemplateData", () => {
  let lexicon: I18nLexicon;

  beforeAll(async () => {
    lexicon = await loadLexiconLanguage({ lang: "en" });
  });

  const build = ({
    printable = {},
    ...args
  }: Partial<Omit<Parameters<typeof buildPayslipsTemplateData>[0], "payslips">> & {
    printable?: Partial<PrintablePayslip>;
  } = {}) => {
    const {
      organization: printedOrganization,
      payslips: [first],
    } = buildPayslipsTemplateData({
      language: DefaultTemplateLanguage.EN,
      organization,
      lexicon,
      payslips: [
        {
          payslip,
          aggregates: {
            id: ID,
            organizationId: ORGANIZATION_ID,
            payslipId: PAYSLIP_ID,
            grossAmount: 500_000n,
            toPayAmount: 463_500n,
          },
          employee,
          bankRelation,
          currency,
          lines: [],
          contributions: [],
          ...printable,
        },
      ],
      ...args,
    }).nullish;

    if (first === undefined) {
      throw new Error("Expected a payslip");
    }

    return { organization: printedOrganization, ...first };
  };

  test("returns the organization with the name of its country", () => {
    expect(build().organization).toEqual({
      name: "Acme Inc.",
      careOf: null,
      address: "1 Main Street",
      buildingNumber: null,
      postalCode: "10001",
      city: "New York",
      country: { code: "US", name: "United States" },
      email: "hello@acme.test",
      phone: "+12125550100",
      website: "https://acme.test",
    });
  });

  test("returns the employee with the IBAN in groups of four", () => {
    expect(build().employee).toEqual({
      firstName: "Anne",
      lastName: "Muster",
      socialInsuranceNumber: "756.1234.5678.97",
      careOf: null,
      address: "Bahnhofstrasse 1",
      buildingNumber: null,
      postalCode: "8001",
      city: "Zürich",
      country: { code: "CH", name: "Switzerland" },
      iban: "CH93 0076 2011 6238 5295 7",
    });
  });

  test("returns no IBAN without bank account", () => {
    expect(build({ printable: { bankRelation: null } }).employee.iban).toBeNull();
  });

  test("returns the month and the totals", () => {
    const data = build({ printable: { contributions: [toContribution(), pension] } });

    expect(data).toMatchObject({
      status: PayslipStatus.ISSUED,
      month: "March 2026",
      startOn: "03/01/2026",
      endOn: "03/31/2026",
      currency: "USD",
      gross: "$5,000.00",
      totalDeductions: "-$465.00",
      net: "$4,535.00",
      toPay: "$4,635.00",
    });
  });

  test.each([
    { startOn: "2026-02-01", endOn: "2026-02-28", month: "February 2026" },
    { startOn: "2026-12-01", endOn: "2026-12-31", month: "December 2026" },
    { startOn: "2026-03-16", endOn: "2026-03-31", month: null },
    { startOn: "2026-03-01", endOn: "2026-03-15", month: null },
  ])("returns the month $month from $startOn to $endOn", ({ startOn, endOn, month }) => {
    const data = build({
      printable: { payslip: { ...payslip, startOn: new Date(startOn), endOn: new Date(endOn) } },
    });

    expect(data.month).toBe(month);
  });

  test("formats the amounts with the decimals of the currency", () => {
    const data = build({
      printable: { currency: { ...currency, code: "JPY", decimals: 0 } },
    });

    expect(data.gross).toBe("¥500,000");
  });

  test("returns no country for an organization without one", () => {
    const { organization: data } = build({ organization: { ...organization, country: null } });

    expect(data.country).toBeNull();
  });

  test("returns the month in the language of the document", () => {
    expect(build({ language: DefaultTemplateLanguage.FR }).month).toBe("mars 2026");
  });

  test("throws without payslip", () => {
    expect(() =>
      buildPayslipsTemplateData({
        language: DefaultTemplateLanguage.EN,
        organization,
        lexicon,
        payslips: [],
      }),
    ).toThrow();
  });

  describe("lines", () => {
    test("separates the lines outside the gross salary", () => {
      const { lines, otherLines } = build({
        printable: {
          lines: [
            toLine({ code: "6000", inGrossSalary: false, amount: 10_000n }),
            toLine({ code: "1000" }),
          ],
        },
      });

      expect(lines).toEqual([
        {
          name: "Monthly salary",
          quantity: "1",
          unitPrice: "$5,000.00",
          amount: "$5,000.00",
        },
      ]);
      expect(otherLines.map(({ amount }) => amount)).toEqual(["$100.00"]);
    });

    test("returns the amount of a deduction as negative", () => {
      const { lines } = build({
        printable: { lines: [toLine({ kind: WageTypeKind.DEDUCTION, amount: 10_000n })] },
      });

      expect(lines[0]?.amount).toBe("-$100.00");
    });

    test("returns the correction of a previous month as negative", () => {
      const { lines } = build({ printable: { lines: [toLine({ amount: -10_000n })] } });

      expect(lines[0]?.amount).toBe("-$100.00");
    });

    test("sorts the lines by wage type code", () => {
      const { lines } = build({
        printable: { lines: [toLine({ code: "1210" }), toLine({ code: "1000" })] },
      });

      expect(lines.map(({ name }) => name)).toEqual(["Monthly salary", "Bonus"]);
    });

    test.each([
      { code: "1000", name: "Base pay", expected: "Base pay" },
      { code: "1000", name: null, expected: "Monthly salary" },
      { code: "custom", name: null, expected: "custom" },
    ])("names the wage type $code $expected", ({ code, name, expected }) => {
      const { lines } = build({ printable: { lines: [toLine({ code, name })] } });

      expect(lines[0]?.name).toBe(expected);
    });
  });

  describe("deductions", () => {
    test("returns the base, the rate and the negative amount", () => {
      const { deductions } = build({ printable: { contributions: [toContribution()] } });

      expect(deductions).toEqual([
        {
          name: "Social security (AHV/IV/EO)",
          base: "$5,000.00",
          rate: "5.3 %",
          amount: "-$265.00",
        },
      ]);
    });

    test("returns no base and no rate for a fixed amount", () => {
      const { deductions } = build({ printable: { contributions: [pension] } });

      expect(deductions).toEqual([
        { name: "Occupational pension (BVG)", base: null, rate: null, amount: "-$200.00" },
      ]);
    });

    test("keeps the four decimals of a rate", () => {
      const { deductions } = build({
        printable: { contributions: [toContribution({ rate: 0.7345 })] },
      });

      expect(deductions[0]?.rate).toBe("0.7345 %");
    });

    test("returns a refunded contribution as positive", () => {
      const { deductions, totalDeductions } = build({
        printable: { contributions: [toContribution({ base: -100_000n, amount: -5_300n })] },
      });

      expect(deductions[0]?.amount).toBe("$53.00");
      expect(totalDeductions).toBe("$53.00");
    });

    test("returns the code of a contribution without name", () => {
      const { deductions } = build({
        printable: { contributions: [toContribution({ contribution: "custom" })] },
      });

      expect(deductions[0]?.name).toBe("custom");
    });

    test("sorts the statutory contributions first and the pension last", async () => {
      const { deductions } = build({
        language: DefaultTemplateLanguage.DE,
        lexicon: await loadLexiconLanguage({ lang: "de" }),
        printable: {
          contributions: [
            pension,
            toContribution({
              type: PayslipContributionType.ORGANIZATION,
              contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
            }),
            toContribution({ contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE }),
            toContribution(),
          ],
        },
      });

      expect(deductions.map(({ name }) => name)).toEqual([
        "Sozialversicherungen (AHV/IV/EO)",
        "Arbeitslosenversicherung (ALV)",
        "Nichtberufsunfall (NBU)",
        "Berufliche Vorsorge (BVG)",
      ]);
    });
  });
});
