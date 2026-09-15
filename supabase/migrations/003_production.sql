-- Migration 003 : recettes et production
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).

create table if not exists recipes (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  category   text,
  note       text,
  is_active  boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists recipe_items (
  id         uuid primary key default gen_random_uuid(),
  recipe_id  uuid not null references recipes (id) on delete cascade,
  product_id uuid not null references products (id) on delete cascade,
  quantity   numeric not null,
  constraint recipe_items_quantity_chk check (quantity > 0)
);

create unique index if not exists recipe_items_unique_idx on recipe_items (recipe_id, product_id);

create table if not exists production_plans (
  id         uuid primary key default gen_random_uuid(),
  day        date not null unique,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists production_items (
  id        uuid primary key default gen_random_uuid(),
  plan_id   uuid not null references production_plans (id) on delete cascade,
  recipe_id uuid not null references recipes (id) on delete cascade,
  times     numeric not null default 1,
  status    text not null default 'todo',
  done_by   text,
  done_at   timestamptz,
  constraint production_items_status_chk check (status in ('todo', 'done')),
  constraint production_items_times_chk check (times > 0)
);

create unique index if not exists production_items_unique_idx on production_items (plan_id, recipe_id);
create index if not exists production_items_status_idx on production_items (status);

alter table recipes enable row level security;
alter table recipe_items enable row level security;
alter table production_plans enable row level security;
alter table production_items enable row level security;
