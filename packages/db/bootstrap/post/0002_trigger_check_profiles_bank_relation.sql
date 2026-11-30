-- The bank relation of a profile must belong to the same organization.
CREATE OR REPLACE FUNCTION billing.check_profiles_bank_relation () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.bank_relation_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.bank_relations
    WHERE id = NEW.bank_relation_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Bank account % does not belong to the organization of billing profile %',
      NEW.bank_relation_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_profiles_bank_relation
BEFORE INSERT OR UPDATE OF bank_relation_id ON billing.profiles FOR EACH ROW
EXECUTE FUNCTION billing.check_profiles_bank_relation ();
