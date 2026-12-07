-- Preuve d'acceptation des conditions de location : une réservation ne peut être envoyée qu'après avoir
-- coché « J'accepte les conditions de location ». On garde avec elle la date et la version des conditions
-- en vigueur à ce moment.
-- Quand les conditions changent (src/lib/legal.ts : TERMS_VERSION), redéfinir terms_version() dans une nouvelle migration.
alter table public.bookings
  add column if not exists terms_version text,
  add column if not exists terms_accepted_at timestamptz;

create or replace function public.terms_version() returns text
language sql immutable as $$ select '2026-12-07'::text $$;

create or replace function public.stamp_terms() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.terms_version := public.terms_version();
  new.terms_accepted_at := now();
  return new;
end $$;

drop trigger if exists bookings_stamp_terms on public.bookings;
create trigger bookings_stamp_terms before insert on public.bookings
  for each row execute function public.stamp_terms();

revoke all on function public.stamp_terms() from public, anon, authenticated;
