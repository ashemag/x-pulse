-- X pulse: one generated
-- snapshot per Pacific day, plus a 7-day cache of X profiles so repeat
-- voices aren't re-read (X bills per user returned). Service role only.
create table public.x_pulse_days (
  day date primary key,
  status text not null check (status in ('generating', 'ready', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  claimed_at timestamptz,
  error text check (error is null or length(error) <= 500),
  pulse jsonb check (pulse is null or jsonb_typeof(pulse) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'ready' or pulse is not null)
);
alter table public.x_pulse_days enable row level security;
revoke all on public.x_pulse_days from public, anon, authenticated, service_role;
grant select, insert, update on public.x_pulse_days to service_role;

create table public.x_pulse_profiles (
  id text primary key check (id ~ '^[0-9]{1,25}$'),
  profile jsonb not null check (jsonb_typeof(profile) = 'object'),
  saved_at timestamptz not null default now()
);
alter table public.x_pulse_profiles enable row level security;
revoke all on public.x_pulse_profiles from public, anon, authenticated, service_role;
grant select, insert, update on public.x_pulse_profiles to service_role;

-- Reserves the day's single generation. False when the day is ready, is
-- generating (for up to 10 minutes), or failed within the hour or 3 times.
create function public.claim_x_pulse(p_day date)
returns boolean
language plpgsql security invoker set search_path = '' as $$
declare current_day public.x_pulse_days;
begin
  insert into public.x_pulse_days(day, status, attempts)
    values (p_day, 'failed', 0)
    on conflict (day) do nothing;
  select * into current_day from public.x_pulse_days where day = p_day for update;
  if current_day.status = 'ready' then return false; end if;
  if current_day.status = 'generating' and current_day.claimed_at > now() - interval '10 minutes' then
    return false;
  end if;
  if current_day.status = 'failed' and current_day.attempts > 0
    and (current_day.attempts >= 3 or current_day.claimed_at > now() - interval '1 hour') then
    return false;
  end if;
  update public.x_pulse_days
    set status = 'generating', attempts = current_day.attempts + 1, claimed_at = now(),
        error = null, updated_at = now()
    where day = p_day;
  return true;
end $$;
revoke all on function public.claim_x_pulse(date) from public, anon, authenticated;
grant execute on function public.claim_x_pulse(date) to service_role;
