-- Enforce one application per alumnus for each leadership position.
-- This still allows an alumnus to apply for different positions.
create unique index if not exists candidates_one_application_per_position_idx
on public.candidates (user_id, position);
