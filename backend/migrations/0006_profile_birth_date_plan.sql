-- Date of birth: set once (at sign-up or in Settings), then locked.
-- Plan: which tier the user is on. Only 'free' is in use until payments are approved.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS birth_date date;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free';
DO $$ BEGIN
  ALTER TABLE profiles ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('free', 'standard', 'plus'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE profiles ADD CONSTRAINT profiles_birth_date_check CHECK (birth_date IS NULL OR birth_date BETWEEN DATE '1900-01-01' AND CURRENT_DATE);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Users may not change their own birth date or plan directly through Supabase's REST API.
CREATE OR REPLACE FUNCTION profiles_lock_fields() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.birth_date IS NOT NULL AND NEW.birth_date IS DISTINCT FROM OLD.birth_date THEN
    RAISE EXCEPTION 'birth_date is locked' USING ERRCODE = 'check_violation';
  END IF;
  -- Signed-in browser users (Supabase roles) can never change their own plan.
  IF current_user IN ('authenticated', 'anon') AND NEW.plan IS DISTINCT FROM OLD.plan THEN
    RAISE EXCEPTION 'plan can only be changed by the server' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_lock_fields ON profiles;
CREATE TRIGGER profiles_lock_fields BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION profiles_lock_fields();
