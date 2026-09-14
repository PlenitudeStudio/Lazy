-- Migration 002 : journal des incidents techniques
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).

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
