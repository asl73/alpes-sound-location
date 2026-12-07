-- Solde réglé en ligne par le client, depuis son espace (carte, page Stripe).
-- Appelée par le webhook (clé serveur uniquement), sous le même verrou que confirm_payment.
-- Note le solde comme réglé si la réservation est confirmée et que le solde est encore dû.
-- Sinon le paiement est noté « à rembourser » et la fonction en donne la raison :
-- rembourser_solde_deja_regle ou rembourser_annulee. Un même paiement reçu deux fois n'est traité qu'une fois (deja_traite).
create or replace function public.confirm_balance(p_booking uuid, p_amount numeric, p_ref text) returns text
language plpgsql security definer set search_path = public as $$
declare
  b public.bookings%rowtype;
  v_reason text;
begin
  perform pg_advisory_xact_lock(hashtext('asl_booking_reference'));
  select * into b from public.bookings where id = p_booking for update;
  if not found then return 'inconnue'; end if;
  if exists (select 1 from public.payments where provider = 'stripe' and provider_ref = p_ref) then return 'deja_traite'; end if;

  if b.status not in ('confirmee', 'terminee') then v_reason := 'annulee';
  elsif b.balance_paid_at is not null or (b.total is not null and coalesce(b.deposit_paid_amount, 0) >= b.total) then v_reason := 'solde_deja_regle';
  end if;

  if v_reason is null then
    update public.bookings set balance_paid_at = now() where id = p_booking;
    insert into public.payments (booking_id, amount, provider, provider_ref, status) values (p_booking, p_amount, 'stripe', p_ref, 'paid');
    return 'solde_regle';
  end if;
  insert into public.payments (booking_id, amount, provider, provider_ref, status) values (p_booking, p_amount, 'stripe', p_ref, 'a_rembourser');
  return 'rembourser_' || v_reason;
end $$;

revoke all on function public.confirm_balance(uuid, numeric, text) from public, anon, authenticated;
grant execute on function public.confirm_balance(uuid, numeric, text) to service_role;
