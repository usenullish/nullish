import * as pg from "drizzle-orm/pg-core";
import { countryCode } from "./_country";

const commonAddressFields = () => ({
  careOf: pg.text(),
  address: pg.text(),
  buildingNumber: pg.varchar({ length: 16 }),
});

export const addressFieldsOptional = () => ({
  ...commonAddressFields(),
  postalCode: pg.text(),
  city: pg.text(),
  country: countryCode(),
});

export const addressFields = () => ({
  ...commonAddressFields(),
  postalCode: pg.text().notNull(),
  city: pg.text().notNull(),
  country: countryCode().notNull(),
});
