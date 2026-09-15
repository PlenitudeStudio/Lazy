-- Migration 005 : mise à jour atomique du stock
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).
--
-- Sans cette fonction, deux personnes qui sortent du stock en même temps
-- lisent la même quantité de départ : la seconde écriture écrase la première
-- et une sortie disparaît. La fonction verrouille la ligne le temps du calcul.

create or replace function adjust_stock(p_product uuid, p_delta numeric)
returns table (applied numeric, resulting numeric)
language plpgsql
as $$
declare
  before_qty numeric;
  new_qty    numeric;
begin
  select quantity into before_qty from products where id = p_product for update;
  if before_qty is null then
    return;
  end if;

  new_qty := greatest(0, round(before_qty + p_delta, 3));
  update products set quantity = new_qty where id = p_product;

  return query select round(new_qty - before_qty, 3), new_qty;
end $$;

-- ---------------------------------------------------------------------------
-- Tentatives de connexion : un code à 4 chiffres se devine en 10 000 essais.
-- On garde la trace des échecs pour bloquer temporairement après 5 erreurs.
-- ---------------------------------------------------------------------------

create table if not exists login_attempts (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  failed_at   timestamptz not null default now()
);

create index if not exists login_attempts_idx on login_attempts (employee_id, failed_at desc);

alter table login_attempts enable row level security;
