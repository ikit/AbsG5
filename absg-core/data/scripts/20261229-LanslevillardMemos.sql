-- Lanslevillard : les mémos du calendrier remplacent les choses à prévoir.
-- À passer en prod après 20261229-LanslevillardInventaireFinances.sql et avant de déployer.
-- Les noms des contraintes sont ceux que génère TypeORM.
BEGIN;

CREATE TABLE lanslevillard_memo (
    id serial CONSTRAINT "PK_033954717bb79e92986617f7071" PRIMARY KEY,
    date date NOT NULL,
    text text NOT NULL,
    icon character varying NOT NULL,
    people character varying,
    "createdAt" timestamp without time zone NOT NULL DEFAULT now(),
    "authorId" integer CONSTRAINT "FK_43598752e89df9615773bb3855f" REFERENCES "user"(id)
);
COMMENT ON COLUMN lanslevillard_memo.id IS 'id';
COMMENT ON COLUMN lanslevillard_memo.date IS 'Jour du calendrier où le mémo est affiché';
COMMENT ON COLUMN lanslevillard_memo.text IS 'Texte libre';
COMMENT ON COLUMN lanslevillard_memo.icon IS 'Icône: pen, bulb, star, warning, wrench, parcel, clothing, key, cleaning, shopping';
COMMENT ON COLUMN lanslevillard_memo.people IS 'Personnes concernées (texte libre)';
COMMENT ON COLUMN lanslevillard_memo."createdAt" IS 'Date d''enregistrement';
COMMENT ON COLUMN lanslevillard_memo."authorId" IS 'user_id';

-- Reprise des choses à prévoir pas encore faites ; sans date, elles sont posées sur leur jour de création
INSERT INTO lanslevillard_memo (date, text, icon, people, "createdAt", "authorId")
SELECT COALESCE(i."dueDate", i."createdAt"::date), i.label,
       CASE i.kind WHEN 'bring' THEN 'parcel' WHEN 'work' THEN 'wrench' ELSE 'pen' END,
       (SELECT string_agg(u.username, ', ' ORDER BY u.username)
          FROM lanslevillard_item_assignees_user a JOIN "user" u ON u.id = a."userId"
         WHERE a."lanslevillardItemId" = i.id),
       i."createdAt", i."authorId"
  FROM lanslevillard_item i
 WHERE NOT i.done
 ORDER BY i.id;

-- Les anciennes tables ne servent plus. Elles sont gardées par précaution ; pour les supprimer après vérification :
-- DROP TABLE lanslevillard_item_assignees_user; DROP TABLE lanslevillard_item;

COMMIT;
