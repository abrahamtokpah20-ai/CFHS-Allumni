# CFHS Alumni Election Portal

A small Next.js portal for the Christian Foundation High School Alumni Association election, connected to the existing Supabase project `sgmmtacyaccykvxsrjyf`.

## Alumni registration and login

Members register with:
- Full name
- Current address
- Phone number in international format (for example, `+231...`)
- Year of graduation
- One classmate's full name as a reference
- A six-digit PIN, entered twice

There is no email OTP, SMS OTP, or automatic identity verification. After registration, the profile is marked `pending` and appears in the Election Commissioner's dashboard. The Commissioner reviews the submitted details and approves or rejects the member. Only approved alumni can apply for candidacy or vote.

Members sign in with their phone number and six-digit PIN. Supabase Auth stores the PIN as a password hash; the PIN is not stored in the alumni profile table.

## Required Supabase Auth setting

Before testing registration, open the Supabase project `CFHS-Alumni-Election`:

1. Go to **Authentication** → **Sign In / Providers**.
2. Open **Phone** and enable the Phone provider.
3. Turn **Confirm phone** OFF. This is required because the association has chosen Commissioner review instead of phone OTP verification.
4. Save the settings.

No SMS provider is needed when phone confirmation is disabled. Do not enable OTP for this portal.

## Environment variables

Set these in Vercel for Production, Preview and Development:

- `NEXT_PUBLIC_SUPABASE_URL=https://sgmmtacyaccykvxsrjyf.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=<the project's publishable key>`

The publishable/anon key is intended for browser use. Never put a Supabase service-role key or secret key in this project or in a `NEXT_PUBLIC_` variable.

## Run locally

```bash
npm install
cp .env.example .env.local
# Edit .env.local with the project's URL and publishable key
npm run dev
```

## Election features

- Commissioner approval/rejection of alumni registrations, with access to their submitted address, phone number, graduation year and classmate reference.
- Candidate applications for President, Vice President, Secretary General, Financial Secretary, Treasurer, and Spokesperson / PRO.
- Candidate approval/rejection by the Commissioner.
- Online voting for approved alumni.
- Commissioner entry of physical ballots using the same voter participation register as online votes.
- One vote per alumnus per position across both voting channels.
- Election status control and public results after results are published.
- Two-year leadership term.

## Important security note

A six-digit numeric PIN is weaker than a longer password. The PIN is handled by Supabase Auth (not stored in the alumni profile table), but members should not reuse an ATM or banking PIN. The Commissioner must approve every registration before election actions are allowed. Test registration, approval, login, candidate submission and both voting methods before announcing the portal as open.

## Commissioner setup

The designated Commissioner must first register through the portal. An authorized project administrator must then set `is_commissioner = true` for that user's approved row in `public.alumni_profiles`. Do not grant this role through user-editable profile metadata.

## Database notes

The existing alumni, candidates, election settings, vote records and voter participation tables are retained. The alumni profile table now includes `current_address` and `classmate_reference`; email is optional, and phone number is unique and required for the new registration flow. The unique constraint on `(user_id, position)` in `voter_participation` prevents duplicate voting online or at the physical poll.

### Candidate application rules

- Candidate applications are accepted only while the election status is **Registration**.
- Only alumni whose profiles are approved can apply.
- An alumnus may submit one application for each position; duplicate applications for the same position are blocked in both the portal and database.
- Applicants may apply for more than one of the six positions if they choose.
- Every application starts as `pending` and must be approved or rejected by the Election Commissioner before appearing publicly.
