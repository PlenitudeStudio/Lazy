-- ===========================================================================
-- Lazy Suzy - Planning & Stocks
-- Schema PostgreSQL a executer dans Supabase (SQL Editor > New query > Run)
-- Ce script est idempotent : vous pouvez le relancer sans risque.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Reglages generaux (ligne unique, id = 1)
-- ---------------------------------------------------------------------------
create table if not exists settings (
  id                      int primary key default 1,
  restaurant_name         text    not null default 'Mon restaurant',
  min_rest_days_per_week  int     not null default 2,
  max_consecutive_days    int     not null default 6,
  prefer_consecutive_rest boolean not null default true,
  enforce_rest_11h        boolean not null default false,
  allow_split_shifts      boolean not null default true,
  max_split_shifts_week   int     not null default 6,
  min_shift_hours         numeric not null default 3,
  max_staff_per_service   int     not null default 4,
  retention_days          int     not null default 365,
  updated_at              timestamptz not null default now(),
  constraint settings_singleton check (id = 1)
);

insert into settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Personnel
-- competences possibles : salle, plancha, wrap, ouverture, fermeture
-- rest_days / fixed : 1 = lundi ... 7 = dimanche (norme ISO)
-- ---------------------------------------------------------------------------
create table if not exists employees (
  id                 uuid primary key default gen_random_uuid(),
  first_name         text    not null,
  contract_hours     numeric not null default 35,
  skills             text[]  not null default '{}',
  fixed_rest_days    int[]   not null default '{}',
  respect_fixed_rest boolean not null default true,
  pin_hash           text,
  hours_balance      numeric not null default 0,
  is_active          boolean not null default true,
  sort_order         int     not null default 0,
  contract_start     date,
  contract_end       date,
  created_at         timestamptz not null default now()
);

create index if not exists employees_active_idx on employees (is_active, sort_order);

-- ---------------------------------------------------------------------------
-- Indisponibilites saisies par le salarie
-- service : 'midi' | 'soir' | null (= journee entiere)
-- ---------------------------------------------------------------------------
create table if not exists availabilities (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  day         date not null,
  service     text,
  reason      text,
  created_at  timestamptz not null default now(),
  constraint availabilities_service_chk check (service is null or service in ('midi', 'soir'))
);

create index if not exists availabilities_day_idx on availabilities (day);
create unique index if not exists availabilities_unique_idx
  on availabilities (employee_id, day, coalesce(service, 'jour'));

-- ---------------------------------------------------------------------------
-- Demandes de conges payes (validees par l'admin)
-- ---------------------------------------------------------------------------
create table if not exists leave_requests (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  start_day   date not null,
  end_day     date not null,
  status      text not null default 'pending',
  note        text,
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  constraint leave_status_chk check (status in ('pending', 'approved', 'rejected')),
  constraint leave_range_chk check (end_day >= start_day)
);

create index if not exists leave_requests_range_idx on leave_requests (start_day, end_day);

-- ---------------------------------------------------------------------------
-- Horaires d'ouverture par jour et par service
-- early_start : heure d'arrivee anticipee d'une personne (livraison du mercredi)
-- ---------------------------------------------------------------------------
create table if not exists day_templates (
  weekday     int  not null,
  service     text not null,
  start_time  text not null,
  end_time    text not null,
  early_start text,
  is_open     boolean not null default true,
  primary key (weekday, service),
  constraint day_templates_weekday_chk check (weekday between 1 and 7),
  constraint day_templates_service_chk check (service in ('midi', 'soir'))
);

-- ---------------------------------------------------------------------------
-- Besoins en personnel par jour / service / poste
-- ---------------------------------------------------------------------------
create table if not exists role_needs (
  weekday  int  not null,
  service  text not null,
  role     text not null,
  quantity int  not null default 1,
  primary key (weekday, service, role),
  constraint role_needs_weekday_chk check (weekday between 1 and 7),
  constraint role_needs_service_chk check (service in ('midi', 'soir')),
  constraint role_needs_role_chk check (role in ('salle', 'plancha', 'wrap'))
);

-- ---------------------------------------------------------------------------
-- Plannings hebdomadaires (conserves au moins 1 an - voir purge plus bas)
-- ---------------------------------------------------------------------------
create table if not exists schedules (
  id           uuid primary key default gen_random_uuid(),
  week_start   date not null unique,
  status       text not null default 'draft',
  generated_at timestamptz,
  balance_applied boolean not null default false,
  updated_at   timestamptz not null default now(),
  constraint schedules_status_chk check (status in ('draft', 'published'))
);

create table if not exists shifts (
  id          uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references schedules (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  day         date not null,
  service     text not null,
  role        text not null,
  start_time  text not null,
  end_time    text not null,
  is_opener   boolean not null default false,
  is_closer   boolean not null default false,
  is_manual   boolean not null default false,
  note        text,
  constraint shifts_service_chk check (service in ('midi', 'soir'))
);

alter table schedules add column if not exists balance_applied boolean not null default false;

-- Compteur d'heures : un écart mémorisé par salarié et par semaine publiée.
-- Jamais purgée, pour garder l'historique au-delà des 31 jours de plannings.
create table if not exists week_balances (
  id             uuid primary key default gen_random_uuid(),
  employee_id    uuid not null references employees (id) on delete cascade,
  week_start     date not null,
  worked_hours   numeric not null default 0,
  contract_hours numeric not null default 0,
  delta_hours    numeric not null default 0,
  updated_at     timestamptz not null default now()
);

create unique index if not exists week_balances_unique_idx
  on week_balances (employee_id, week_start);
create index if not exists week_balances_week_idx on week_balances (week_start);

create index if not exists shifts_schedule_idx on shifts (schedule_id);
create index if not exists shifts_day_idx on shifts (day);

-- ---------------------------------------------------------------------------
-- Fournisseurs
-- order_days / delivery_days : 1 = lundi ... 7 = dimanche
-- ---------------------------------------------------------------------------
create table if not exists suppliers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  contact_name  text,
  email         text,
  phone         text,
  order_days    int[] not null default '{}',
  delivery_days int[] not null default '{}',
  note          text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Produits
-- unit        : unite de suivi du stock (kg, L, piece, sachet...)
-- pack_size   : nombre d'unites dans un conditionnement d'achat (carton de 6 kg = 6)
-- pack_label  : libelle du conditionnement (carton, colis, caisse...)
-- min_quantity: quantite minimale necessaire entre deux livraisons (seuil)
-- ---------------------------------------------------------------------------
create table if not exists products (
  id           uuid primary key default gen_random_uuid(),
  name         text    not null,
  supplier_id  uuid references suppliers (id) on delete set null,
  category     text,
  unit         text    not null default 'piece',
  pack_size    numeric not null default 1,
  pack_label   text    not null default 'carton',
  min_quantity numeric not null default 0,
  quantity     numeric not null default 0,
  is_active    boolean not null default true,
  sort_order   int     not null default 0,
  created_at   timestamptz not null default now(),
  constraint products_pack_chk check (pack_size > 0)
);

create index if not exists products_supplier_idx on products (supplier_id);
create index if not exists products_active_idx on products (is_active, name);

-- ---------------------------------------------------------------------------
-- Mouvements de stock (historique complet)
-- kind : reception | sortie | inventaire | correction
-- delta: variation appliquee au stock, en unite de suivi (signee)
-- ---------------------------------------------------------------------------
create table if not exists stock_movements (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products (id) on delete cascade,
  employee_id uuid references employees (id) on delete set null,
  author      text,
  kind        text    not null,
  delta       numeric not null,
  resulting   numeric not null,
  note        text,
  created_at  timestamptz not null default now(),
  constraint stock_kind_chk check (kind in ('reception', 'sortie', 'inventaire', 'correction'))
);

create index if not exists stock_movements_product_idx on stock_movements (product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Donnees par defaut : horaires et besoins decrits par le restaurant
-- ---------------------------------------------------------------------------
insert into day_templates (weekday, service, start_time, end_time, early_start) values
  (1, 'midi', '10:00', '14:30', null),
  (1, 'soir', '17:45', '22:30', null),
  (2, 'midi', '10:00', '14:30', null),
  (2, 'soir', '17:45', '22:30', null),
  (3, 'midi', '10:00', '14:30', '09:30'),
  (3, 'soir', '17:45', '22:30', null),
  (4, 'midi', '10:00', '14:30', null),
  (4, 'soir', '17:45', '22:30', null),
  (5, 'midi', '10:00', '14:30', null),
  (5, 'soir', '17:45', '23:30', null),
  (6, 'midi', '10:00', '15:00', null),
  (6, 'soir', '17:45', '23:30', null),
  (7, 'midi', '10:00', '14:30', null),
  (7, 'soir', '17:45', '22:30', null)
on conflict (weekday, service) do nothing;

insert into role_needs (weekday, service, role, quantity) values
  (1, 'midi', 'salle', 1), (1, 'midi', 'plancha', 1),
  (1, 'soir', 'salle', 1), (1, 'soir', 'plancha', 1), (1, 'soir', 'wrap', 1),
  (2, 'midi', 'salle', 1), (2, 'midi', 'plancha', 1),
  (2, 'soir', 'salle', 1), (2, 'soir', 'plancha', 1), (2, 'soir', 'wrap', 1),
  (3, 'midi', 'salle', 1), (3, 'midi', 'plancha', 1),
  (3, 'soir', 'salle', 1), (3, 'soir', 'plancha', 1), (3, 'soir', 'wrap', 1),
  (4, 'midi', 'salle', 1), (4, 'midi', 'plancha', 1),
  (4, 'soir', 'salle', 1), (4, 'soir', 'plancha', 1), (4, 'soir', 'wrap', 1),
  (5, 'midi', 'salle', 1), (5, 'midi', 'plancha', 1),
  (5, 'soir', 'salle', 1), (5, 'soir', 'plancha', 1), (5, 'soir', 'wrap', 1),
  (6, 'midi', 'salle', 1), (6, 'midi', 'plancha', 1), (6, 'midi', 'wrap', 1),
  (6, 'soir', 'salle', 1), (6, 'soir', 'plancha', 1), (6, 'soir', 'wrap', 1),
  (7, 'midi', 'salle', 1), (7, 'midi', 'plancha', 1),
  (7, 'soir', 'salle', 1), (7, 'soir', 'plancha', 1)
on conflict (weekday, service, role) do nothing;

-- ---------------------------------------------------------------------------
-- Securite : l'application se connecte cote serveur avec la cle service_role.
-- On active RLS sans policy publique : aucune lecture directe n'est possible
-- depuis un navigateur avec la cle anonyme.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'settings', 'employees', 'availabilities', 'leave_requests',
    'day_templates', 'role_needs', 'schedules', 'shifts', 'week_balances',
    'suppliers', 'products', 'stock_movements'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Purge des plannings de plus de 31 jours (appelee par l'application)
-- ---------------------------------------------------------------------------
create or replace function purge_old_schedules(days int default 365)
returns int
language plpgsql
as $$
declare removed int;
begin
  delete from schedules where week_start < current_date - days;
  get diagnostics removed = row_count;
  return removed;
end $$;
-- ---------------------------------------------------------------------------
-- Journal des incidents techniques
-- ---------------------------------------------------------------------------
create table if not exists incidents (
  id          uuid primary key default gen_random_uuid(),
  context     text not null,
  message     text not null,
  detail      text,
  fingerprint text not null,
  occurrences int  not null default 1,
  status      text not null default 'new',
  notified_at timestamptz,
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  constraint incidents_status_chk check (status in ('new', 'resolved'))
);

create unique index if not exists incidents_fingerprint_idx on incidents (fingerprint);
create index if not exists incidents_status_idx on incidents (status, last_seen desc);

alter table incidents enable row level security;

-- ---------------------------------------------------------------------------
-- Recettes et production
-- ---------------------------------------------------------------------------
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

-- une seule ligne « à faire » par recette, mais autant de « fait » que de
-- passages réels : on peut reprogrammer dans la journée ce qui est déjà fait
drop index if exists production_items_unique_idx;
create unique index if not exists production_items_todo_idx
  on production_items (plan_id, recipe_id)
  where status = 'todo';
create index if not exists production_items_status_idx on production_items (status);

alter table recipes enable row level security;
alter table recipe_items enable row level security;
alter table production_plans enable row level security;
alter table production_items enable row level security;

-- ---------------------------------------------------------------------------
-- Catégories de produits
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Mise à jour atomique du stock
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
  employee_id uuid references employees (id) on delete cascade,
  ip          text,
  failed_at   timestamptz not null default now()
);

create index if not exists login_attempts_idx on login_attempts (employee_id, failed_at desc);
create index if not exists login_attempts_ip_idx on login_attempts (ip, failed_at desc);

alter table login_attempts enable row level security;

-- ---------------------------------------------------------------------------
-- Procédures et réalisation des recettes
-- ---------------------------------------------------------------------------
-- Étapes de réalisation d'une recette (la note courte reste à part)
alter table recipes add column if not exists steps text;

create table if not exists procedures (
  id         uuid primary key default gen_random_uuid(),
  domain     text not null,
  section    text not null,
  title      text not null,
  content    text,
  sort_order int  not null default 0,
  updated_at timestamptz not null default now(),
  updated_by text,
  constraint procedures_domain_chk check (domain in ('cuisine', 'service'))
);

create unique index if not exists procedures_unique_idx on procedures (domain, section);

alter table procedures enable row level security;

-- ---------------------------------------------------------------------------
-- Remontée de cave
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

drop index if exists restock_items_unique_idx;
create unique index if not exists restock_items_todo_idx
  on restock_items (plan_id, product_id)
  where status = 'todo';
create index if not exists restock_items_status_idx on restock_items (status);

alter table restock_items enable row level security;

-- ---------------------------------------------------------------------------
-- Migration 010 (bases créées avant elle) : mêmes changements, relançables
-- ---------------------------------------------------------------------------
alter table employees add column if not exists contract_start date;
alter table employees add column if not exists contract_end date;
alter table login_attempts alter column employee_id drop not null;
alter table login_attempts add column if not exists ip text;
create index if not exists login_attempts_ip_idx on login_attempts (ip, failed_at desc);
update settings set retention_days = greatest(retention_days, 365);
alter table settings alter column retention_days set default 365;
