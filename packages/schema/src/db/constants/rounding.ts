/**
 * How amounts are rounded, in the smallest unit of the base currency of the organization: to the
 * unit (e.g. the cent) or to five units (e.g. 5 Rappen, Swissdec ELM 6.0.1, Kap. 5.1.1 Rundung).
 */
export enum Rounding {
  UNIT = "unit",
  FIVE_UNITS = "five_units",
}
