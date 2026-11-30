-- The settings and the accounts of a profile belong to the organization of their profile. Since a
-- profile never changes organization (see check_profiles_organization), this also keeps their
-- organization immutable.
-- billing.profile_settings
CREATE OR REPLACE FUNCTION billing.check_profile_settings_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM billing.profiles WHERE id = NEW.profile_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent billing.profiles (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON billing.profile_settings FOR EACH ROW
EXECUTE FUNCTION billing.check_profile_settings_organization ();

-- billing.profile_accounts
CREATE OR REPLACE FUNCTION billing.check_profile_accounts_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM billing.profiles WHERE id = NEW.profile_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent billing.profiles (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON billing.profile_accounts FOR EACH ROW
EXECUTE FUNCTION billing.check_profile_accounts_organization ();
