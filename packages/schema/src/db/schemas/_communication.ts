import * as pg from "drizzle-orm/pg-core";
import { languageCode } from "./_language";

export const contactFields = () => ({
  language: languageCode(),
  email: pg.text(),
  phone: pg.text(),
});

export const communicationFields = () => ({
  ...contactFields(),
  website: pg.text(),
});
