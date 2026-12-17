-- Applied to Supabase project sgmmtacyaccykvxsrjyf on 2026-12-16.
-- Existing alumni, candidate, election, vote and participation records are retained.
ALTER TABLE public.alumni_profiles ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.alumni_profiles ADD COLUMN IF NOT EXISTS current_address text;
ALTER TABLE public.alumni_profiles ADD COLUMN IF NOT EXISTS classmate_reference text;
ALTER TABLE public.alumni_profiles ALTER COLUMN phone SET NOT NULL;
ALTER TABLE public.alumni_profiles ALTER COLUMN graduation_year SET NOT NULL;
ALTER TABLE public.alumni_profiles ALTER COLUMN current_address SET NOT NULL;
ALTER TABLE public.alumni_profiles ALTER COLUMN classmate_reference SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS alumni_profiles_phone_unique_idx ON public.alumni_profiles (phone);
ALTER TABLE public.alumni_profiles ADD CONSTRAINT alumni_profiles_phone_e164_check CHECK (phone ~ $$^\+[1-9][0-9]{7,14}$$);
ALTER TABLE public.alumni_profiles ADD CONSTRAINT alumni_profiles_current_address_nonempty CHECK (length(trim(current_address)) > 0);
ALTER TABLE public.alumni_profiles ADD CONSTRAINT alumni_profiles_classmate_reference_nonempty CHECK (length(trim(classmate_reference)) > 0);
