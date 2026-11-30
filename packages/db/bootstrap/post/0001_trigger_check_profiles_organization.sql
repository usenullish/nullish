-- A profile belongs to the organization of its client. Since a client never changes organization
-- (see check_organization_immutable), this also keeps the organization of the profile immutable.
CREATE OR REPLACE FUNCTION billing.check_profiles_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM billing.clients WHERE id = NEW.client_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent billing.clients (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON billing.profiles FOR EACH ROW
EXECUTE FUNCTION billing.check_profiles_organization ();

-- The settings and the accounts of a profile belong to the organization of their profile.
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
