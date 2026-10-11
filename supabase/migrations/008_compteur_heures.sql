-- Migration 008 : compteur d'heures cumulé, semaine après semaine
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).
--
-- À la publication d'une semaine, l'écart de chaque salarié (heures faites −
-- heures de contrat) est mémorisé ici. Le compteur affiché à côté d'une
-- semaine est la somme de tous les écarts enregistrés jusqu'à cette semaine,
-- ajoutée au compteur de départ du salarié (employees.hours_balance).
--
-- Cette table n'est jamais purgée : elle garde l'historique même après la
-- suppression automatique des plannings de plus de 31 jours.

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

alter table week_balances enable row level security;
