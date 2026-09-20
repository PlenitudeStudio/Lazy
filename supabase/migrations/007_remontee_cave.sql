-- Migration 007 : remontée de cave
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).
--
-- Ce qui doit être remonté de la réserve pour une journée donnée. La sortie de
-- stock a lieu au moment où la remontée est validée, pas à la préparation.

create table if not exists restock_items (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid not null references production_plans (id) on delete cascade,
  product_id uuid not null references products (id) on delete cascade,
  quantity   numeric not null default 1,
  status     text not null default 'todo',
  done_by    text,
  done_at    timestamptz,
  constraint restock_items_status_chk check (status in ('todo', 'done')),
  constraint restock_items_quantity_chk check (quantity > 0)
);

create unique index if not exists restock_items_unique_idx on restock_items (plan_id, product_id);
create index if not exists restock_items_status_idx on restock_items (status);

alter table restock_items enable row level security;
