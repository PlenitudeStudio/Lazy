-- Migration 006 : procédures et réalisation des recettes
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).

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
