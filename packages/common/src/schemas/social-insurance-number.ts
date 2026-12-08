import * as z from "zod";

export const SOCIAL_INSURANCE_NUMBER_REGEX = /^756\.\d{4}\.\d{4}\.\d{2}$/;

export const SocialInsuranceNumberSchema = z
  .string()
  .regex(SOCIAL_INSURANCE_NUMBER_REGEX, "Invalid Swiss social insurance number format");
