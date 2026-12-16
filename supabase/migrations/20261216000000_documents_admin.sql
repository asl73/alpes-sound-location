-- Devis et contrats faits depuis la page admin « Devis & Contrats ».
-- Avant : gardés seulement dans le navigateur de l'appareil. Désormais en base, pour les retrouver
-- depuis l'ordinateur comme depuis le téléphone. Une ligne par document (data = le document complet,
-- signatures comprises) ; la ligne id = 'signature-loueur' garde la signature du loueur.
create table if not exists public.admin_documents (
  id text primary key,
  kind text not null check (kind in ('devis', 'contrat', 'signature')),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.admin_documents enable row level security;
drop policy if exists "admin_documents_admin" on public.admin_documents;
create policy "admin_documents_admin" on public.admin_documents
  for all using (public.is_admin()) with check (public.is_admin());

revoke all on public.admin_documents from anon;
grant select, insert, update, delete on public.admin_documents to authenticated;
