-- Migration 009 : refaire dans la même journée ce qui est déjà fait
-- À exécuter dans Supabase > SQL Editor (relançable sans risque).
--
-- Jusqu'ici une recette ou un produit ne pouvait figurer qu'une seule fois
-- dans la journée : une fois la production réalisée ou la cave remontée, il
-- était impossible d'en redemander dans la même journée.
--
-- On garde une seule ligne « à faire » par recette et par produit (pour que la
-- page « Préparer une journée » reste lisible), mais autant de lignes « fait »
-- que de passages réels.

drop index if exists production_items_unique_idx;
create unique index if not exists production_items_todo_idx
  on production_items (plan_id, recipe_id)
  where status = 'todo';

drop index if exists restock_items_unique_idx;
create unique index if not exists restock_items_todo_idx
  on restock_items (plan_id, product_id)
  where status = 'todo';
