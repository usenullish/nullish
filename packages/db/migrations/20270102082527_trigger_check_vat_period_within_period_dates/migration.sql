-- Replaces core.check_vat_period_within_ledger_period
-- (20261105163310_trigger_check_vat_period_within_period) so that a VAT period ending before it starts
-- is refused by the check vat_periods_end_after_start, whose message is returned to the user.
--
-- The end before the start is skipped here because this trigger runs before the check, and the range
-- would fail to build.
CREATE OR REPLACE FUNCTION core.check_vat_period_within_ledger_period () RETURNS trigger AS $$
BEGIN
  IF NEW.end_on < NEW.start_on THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM ledger.periods
    WHERE organization_id = NEW.organization_id
      AND daterange(start_on, end_on, '[]') @> daterange(NEW.start_on, NEW.end_on, '[]')
  ) THEN
    RAISE EXCEPTION
      'VAT period % to % has no covering ledger period for organization %',
      NEW.start_on, NEW.end_on, NEW.organization_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
