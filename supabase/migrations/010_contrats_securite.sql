-- Migration 010 : dates de contrat, connexion gérant protégée, conservation légale
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).

-- 1. Dates de début et de fin de contrat. Au lendemain de la date de fin, le
--    salarié ne peut plus se connecter et disparaît des plannings suivants.
--    Ses données restent conservées (obligation légale), sans être affichées.
alter table employees add column if not exists contract_start date;
alter table employees add column if not exists contract_end date;

-- 2. Tentatives de connexion gérant : enregistrées par adresse IP, pour bloquer
--    temporairement après plusieurs mots de passe erronés.
alter table login_attempts alter column employee_id drop not null;
alter table login_attempts add column if not exists ip text;
create index if not exists login_attempts_ip_idx on login_attempts (ip, failed_at desc);

-- 3. Les plannings servent de décompte du temps de travail : le Code du travail
--    impose de les conserver au moins un an (art. D3171-16).
update settings set retention_days = greatest(retention_days, 365);
alter table settings alter column retention_days set default 365;
