-- Planning de l'appartement de Lanslevillard : séjours et choses à prévoir.
-- À passer en prod avant de déployer (en développement, TypeORM crée les tables tout seul).
-- Les noms des contraintes sont ceux que génère TypeORM.
BEGIN;

CREATE TABLE lanslevillard_stay (
    id serial CONSTRAINT "PK_813e1dcaf5280bdb67ab89fb257" PRIMARY KEY,
    "startDate" date NOT NULL,
    "endDate" date NOT NULL,
    "arrivalTime" character varying(5),
    "departureTime" character varying(5),
    title character varying NOT NULL,
    kind character varying NOT NULL,
    guests integer,
    notes text,
    "createdAt" timestamp without time zone NOT NULL DEFAULT now(),
    "authorId" integer CONSTRAINT "FK_ee50a165b2dde95cd3a09d6a52d" REFERENCES "user"(id)
);
COMMENT ON COLUMN lanslevillard_stay.id IS 'id';
COMMENT ON COLUMN lanslevillard_stay."startDate" IS 'Jour d''arrivée';
COMMENT ON COLUMN lanslevillard_stay."endDate" IS 'Jour de départ';
COMMENT ON COLUMN lanslevillard_stay."arrivalTime" IS 'Heure d''arrivée au format HH:MM';
COMMENT ON COLUMN lanslevillard_stay."departureTime" IS 'Heure de départ au format HH:MM';
COMMENT ON COLUMN lanslevillard_stay.title IS 'Qui occupe l''appartement';
COMMENT ON COLUMN lanslevillard_stay.kind IS 'Type d''occupation: gueudelot, guibert, guyomard, all, friends, works';
COMMENT ON COLUMN lanslevillard_stay.guests IS 'Nombre de personnes';
COMMENT ON COLUMN lanslevillard_stay.notes IS 'Informations utiles sur le séjour';
COMMENT ON COLUMN lanslevillard_stay."createdAt" IS 'Date d''enregistrement';
COMMENT ON COLUMN lanslevillard_stay."authorId" IS 'user_id';

CREATE TABLE lanslevillard_item (
    id serial CONSTRAINT "PK_4ef8fa3bf28ef09e813d25fbbc5" PRIMARY KEY,
    kind character varying NOT NULL,
    label character varying NOT NULL,
    done boolean NOT NULL DEFAULT false,
    "createdAt" timestamp without time zone NOT NULL DEFAULT now(),
    "stayId" integer CONSTRAINT "FK_2ab4ee4082162d305c786c9576c" REFERENCES lanslevillard_stay(id) ON DELETE SET NULL,
    "authorId" integer CONSTRAINT "FK_c853d9178abe03f1afde7251785" REFERENCES "user"(id)
);
COMMENT ON COLUMN lanslevillard_item.id IS 'id';
COMMENT ON COLUMN lanslevillard_item.kind IS 'Type: bring (à ramener), work (travaux), other (divers)';
COMMENT ON COLUMN lanslevillard_item.label IS 'Ce qu''il faut ramener ou faire';
COMMENT ON COLUMN lanslevillard_item.done IS 'Si c''est fait';
COMMENT ON COLUMN lanslevillard_item."createdAt" IS 'Date d''enregistrement';
COMMENT ON COLUMN lanslevillard_item."stayId" IS 'id';
COMMENT ON COLUMN lanslevillard_item."authorId" IS 'user_id';

COMMIT;
