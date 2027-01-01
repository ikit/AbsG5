-- Lanslevillard : suppression des finances (dépenses et participations au pot commun), retirées du site.
-- À passer APRÈS avoir déployé : l'ancienne version du serveur lit encore ces tables. Peut être relancé sans risque.
-- ATTENTION : les dépenses et les versements saisis sont définitivement perdus. Pour en garder une copie avant :
--   pg_dump -t lanslevillard_expense -t lanslevillard_contribution <base> > lanslevillard_finances.sql
BEGIN;

-- Les participations d'abord : elles font référence aux dépenses
DROP TABLE IF EXISTS "lanslevillard_contribution";
DROP TABLE IF EXISTS "lanslevillard_expense";

COMMIT;
