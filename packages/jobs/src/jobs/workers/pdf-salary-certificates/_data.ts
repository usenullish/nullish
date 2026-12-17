import {
  assertNonNullish,
  formatAmount,
  formatDate,
  isNullish,
  type Nullable,
} from "@usenullish/nullish-common";
import {
  CurrencyType,
  type DefaultTemplateLanguage,
  SalaryCertificateBox,
  SalaryCertificateMarker,
} from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Views } from "@usenullish/nullish-schema/views";
import {
  type SalaryCertificateTemplateData,
  SalaryCertificateTemplateDataSchema,
} from "@usenullish/nullish-templates";
import type { EmploymentEntryExit } from "./_helpers/salary-certificates";

type Organization = Records["Core"]["Organizations"]["Select"];
type Employee = Records["Payroll"]["Employees"]["Select"];
type Currency = Records["Core"]["Currencies"]["Select"];
type SalaryCertificateSummary = Composites["SalaryCertificateSummaries"]["Select"];
type Box = Views["Payroll"]["SalaryCertificateBoxes"]["Select"];

export interface PrintableSalaryCertificate extends SalaryCertificateSummary {
  employee: Employee;
  entryExit: EmploymentEntryExit;
  boxes: Box[];
}

export interface PrintableSalaryCertificates {
  organization: Organization;
  currency: Currency;
  certificates: PrintableSalaryCertificate[];
}

// Box 8 sums the boxes 1 to 7, box 11 subtracts the boxes 9 and 10 from it
const GROSS_SALARY_BOXES = [
  SalaryCertificateBox.BOX_1,
  SalaryCertificateBox.BOX_2_1,
  SalaryCertificateBox.BOX_2_2,
  SalaryCertificateBox.BOX_2_3,
  SalaryCertificateBox.BOX_3,
  SalaryCertificateBox.BOX_4,
  SalaryCertificateBox.BOX_5,
  SalaryCertificateBox.BOX_6,
  SalaryCertificateBox.BOX_7,
];

const NET_SALARY_DEDUCTION_BOXES = [
  SalaryCertificateBox.BOX_9,
  SalaryCertificateBox.BOX_10_1,
  SalaryCertificateBox.BOX_10_2,
];

// The form prints the minus sign of these boxes, their amounts are shown positive
const DEDUCTION_BOXES = [...NET_SALARY_DEDUCTION_BOXES, SalaryCertificateBox.BOX_12];

export const buildSalaryCertificatesTemplateData = ({
  language,
  organization,
  currency,
  certificates,
}: {
  language: DefaultTemplateLanguage;
} & PrintableSalaryCertificates): SalaryCertificateTemplateData => {
  // TODO: duplicate
  const locale = isNullish(organization.country) ? language : `${language}-${organization.country}`;

  // TODO: duplicate
  const toAmount = (amount: bigint): string => {
    const formatted = formatAmount({
      locale,
      amount,
      currency: {
        code: currency.code,
        decimals: currency.decimals,
        iso: currency.type !== CurrencyType.CRYPTO,
      },
    });

    assertNonNullish(
      formatted,
      `Unexpected error while preparing PDF: Amount ${amount} cannot be formatted.`,
    );

    return formatted;
  };

  const countryNames = new Intl.DisplayNames([language], { type: "region" });

  const toCountry = (code: Organization["country"] | Employee["country"]) =>
    isNullish(code) ? null : { code, name: countryNames.of(code) };

  const toCertificate = ({
    certificate,
    attributes,
    employee,
    entryExit,
    boxes,
  }: PrintableSalaryCertificate) => {
    const amounts = new Map(boxes.map(({ box, amount }) => [box, amount]));

    const sumBoxes = (boxesToSum: SalaryCertificateBox[]): bigint =>
      boxesToSum.reduce((sum, box) => sum + (amounts.get(box) ?? 0n), 0n);

    const grossSalary = sumBoxes(GROSS_SALARY_BOXES);
    const netSalary = grossSalary + sumBoxes(NET_SALARY_DEDUCTION_BOXES);

    const toBoxAmount = (box: SalaryCertificateBox): Nullable<string> => {
      const amount = amounts.get(box);

      if (isNullish(amount)) {
        return null;
      }

      return toAmount(DEDUCTION_BOXES.includes(box) ? -amount : amount);
    };

    const markers = attributes?.markers ?? [];

    return {
      employee: {
        firstName: employee.firstName,
        lastName: employee.lastName,
        socialInsuranceNumber: employee.socialInsuranceNumber,
        careOf: employee.careOf,
        address: employee.address,
        postalCode: employee.postalCode,
        city: employee.city,
        country: toCountry(employee.country),
        bornOn: formatDate({ locale, date: employee.bornOn }),
      },
      year: certificate.year,
      startOn: formatDate({ locale, date: entryExit.entryOn }),
      endOn: formatDate({ locale, date: entryExit.exitOn }),
      issuedOn: formatDate({ locale, date: certificate.updatedAt }),
      freeTransport: markers.includes(SalaryCertificateMarker.FREE_TRANSPORT),
      canteenMeals: markers.includes(SalaryCertificateMarker.CANTEEN_MEALS),
      standardExpenses: markers.includes(SalaryCertificateMarker.STANDARD_EXPENSES),
      boxes: Object.fromEntries(
        Object.values(SalaryCertificateBox).map((box) => [box, toBoxAmount(box)]),
      ),
      grossSalary: toAmount(grossSalary),
      netSalary: toAmount(netSalary),
      otherBenefits: attributes?.otherBenefits ?? null,
      remarks: attributes?.remarks ?? null,
    };
  };

  return SalaryCertificateTemplateDataSchema.parse({
    nullish: {
      organization: {
        name: organization.name,
        careOf: organization.careOf,
        address: organization.address,
        postalCode: organization.postalCode,
        city: organization.city,
        country: toCountry(organization.country),
        phone: organization.phone,
      },
      certificates: certificates.map(toCertificate),
    },
  });
};
