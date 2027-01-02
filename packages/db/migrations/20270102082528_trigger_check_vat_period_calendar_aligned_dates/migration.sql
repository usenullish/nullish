-- Replaces core.check_vat_period_calendar_aligned
-- (20261105163311_trigger_check_vat_period_calendar_aligned) so that a VAT period ending before it
-- starts is refused by the check vat_periods_end_after_start, whose message is returned to the user.
--
-- The end before the start is skipped here because this trigger runs before the check, and would
-- refuse the two dates when they are in different calendar periods. The rest is unchanged.
CREATE OR REPLACE FUNCTION core.check_vat_period_calendar_aligned () RETURNS trigger AS $$
DECLARE
  v_payment_method core.vat_payment_method;
  v_months int;
BEGIN
  IF NEW.end_on < NEW.start_on THEN
    RETURN NEW;
  END IF;

  SELECT m.payment_method INTO v_payment_method
  FROM core.vat_methods m
  JOIN ledger.periods p ON p.id = m.period_id
  WHERE m.organization_id = NEW.organization_id
    AND NEW.start_on BETWEEN p.start_on AND p.end_on;

  IF v_payment_method IS NULL THEN
    RETURN NEW;
  END IF;

  v_months := CASE v_payment_method
    WHEN 'net_rate' THEN 6
    WHEN 'effective' THEN 3
  END;

  IF v_months IS NULL THEN
    RAISE EXCEPTION 'Unsupported VAT payment method: %', v_payment_method;
  END IF;

  IF extract(year FROM NEW.start_on) <> extract(year FROM NEW.end_on)
    OR (extract(month FROM NEW.start_on)::int - 1) / v_months
      <> (extract(month FROM NEW.end_on)::int - 1) / v_months THEN
    RAISE EXCEPTION
      'VAT period % to % must fall within a single %-month calendar period for organization %',
      NEW.start_on, NEW.end_on, v_months, NEW.organization_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
