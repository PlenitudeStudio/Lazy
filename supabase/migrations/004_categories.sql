-- Migration 004 : liste des catégories de produits
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).

create table if not exists product_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- deux catégories ne peuvent pas différer seulement par la casse
create unique index if not exists product_categories_name_idx
  on product_categories (lower(name));

alter table product_categories enable row level security;
