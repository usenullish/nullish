import { isNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";

type StatutorySetting = Api["StatutorySettings"]["Client"]["StatutorySetting"];
type Employment = Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
type ExemptionWaiver = Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"];

// The year the employee reaches the retirement age of the statutory settings valid on that birthday
export const retirementYear = ({
  bornOn,
  settings,
}: {
  bornOn: Date;
  settings: StatutorySetting[];
}): Option<number> =>
  settings
    .map(({ startOn, endOn, retirementAge }) => ({
      startOn,
      endOn,
      birthday: new Date(
        Date.UTC(
          bornOn.getUTCFullYear() + retirementAge,
          bornOn.getUTCMonth(),
          bornOn.getUTCDate(),
        ),
      ),
    }))
    .find(
      ({ startOn, endOn, birthday }) =>
        startOn <= birthday && (isNullish(endOn) || birthday <= endOn),
    )
    ?.birthday.getUTCFullYear();

// The years an exemption can be waived, the latest first: from the retirement year, within the
// employment, until its exit or, without one, the retirement year or next year, whichever is later
export const exemptionWaiverYears = ({
  retirementYear,
  employment,
  waivers,
  currentYear,
}: {
  retirementYear: number;
  employment: Employment;
  waivers: ExemptionWaiver[];
  currentYear: number;
}): number[] => {
  const first = Math.max(retirementYear, employment.startOn.getUTCFullYear());
  const last = employment.endOn?.getUTCFullYear() ?? Math.max(retirementYear, currentYear + 1);

  const taken = waivers.map(({ year }) => year);

  return Array.from({ length: Math.max(last - first + 1, 0) }, (_, i) => last - i).filter(
    (year) => !taken.includes(year),
  );
};
