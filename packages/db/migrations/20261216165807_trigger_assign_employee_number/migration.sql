-- An employee gets their number at insert: the next one in the series of their organization. The
-- number cannot be changed afterwards, so that a re-entry, a new employment of the same employee,
-- keeps it.
CREATE OR REPLACE FUNCTION payroll.assign_employee_number () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Inserts of the same organization wait for each other until the transaction ends,
    -- so that two of them cannot read the same highest number.
    PERFORM pg_advisory_xact_lock(hashtextextended('payroll.employees.number:' || NEW.organization_id::text, 0));

    SELECT COALESCE(MAX(e.number), 0) + 1 INTO NEW.number
    FROM payroll.employees e
    WHERE e.organization_id = NEW.organization_id;

    RETURN NEW;
END IF;

  IF NEW.number IS DISTINCT FROM OLD.number THEN
    RAISE EXCEPTION 'number cannot be changed (row %)', OLD.id;
END IF;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER assign_employee_number
BEFORE INSERT OR UPDATE ON payroll.employees FOR EACH ROW
EXECUTE FUNCTION payroll.assign_employee_number ();
