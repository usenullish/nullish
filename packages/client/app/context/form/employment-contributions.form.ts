import type { Api } from "@usenullish/nullish-schema/server";

type EmploymentContribution = Api["EmploymentContributions"]["Client"]["EmploymentContribution"];

export type Contract = Pick<EmploymentContribution, "contribution" | "code">;

export const contractKey = ({ contribution, code }: Contract): string =>
  `${contribution}:${code ?? ""}`;
