import { Repository } from "typeorm";
import { BadRequestError, ForbiddenError, HttpError } from "routing-controllers";
import { getRepository } from "../middleware/database";
import { logger } from "../middleware/logger";
import {
    LANSLEVILLARD_PREVIEW_USERS, formatPeriod, parseItem, parseStay, periodsOverlap
} from "../middleware/lanslevillardHelper";
import { LanslevillardItem, LanslevillardStay, LogModule, User } from "../entities";

/** « notice » prévient toute la famille ; pendant la validation, « info » ne fait que garder une trace */
const LOG_LEVEL = LANSLEVILLARD_PREVIEW_USERS ? "info" : "notice";

/** Planning de l'appartement de Lanslevillard */
class LanslevillardService {
    private staysRepo: Repository<LanslevillardStay> = null;
    private itemsRepo: Repository<LanslevillardItem> = null;

    public initService() {
        this.staysRepo = getRepository(LanslevillardStay);
        this.itemsRepo = getRepository(LanslevillardItem);
    }

    /** Récupère tous les séjours et toutes les choses à prévoir */
    public async getPlanning() {
        const [stays, items] = await Promise.all([
            this.staysRepo.find({ relations: { author: true }, order: { startDate: "ASC", id: "ASC" } }),
            this.itemsRepo.find({ relations: { author: true, stay: true }, order: { id: "ASC" } })
        ]);
        return {
            stays: stays.map(s => this.stayToJson(s)),
            items: items.map(i => this.itemToJson(i))
        };
    }

    /**
     * Crée ou modifie (si l'id est renseigné) un séjour
     * @param data les données du séjour ; allowOverlap = true pour accepter un chevauchement
     * @param user l'utilisateur qui fait la demande
     */
    public async saveStay(data: any, user: User) {
        const values = parseStay(data);
        const isNew = !data.id;
        const stay = isNew ? new LanslevillardStay() : await this.findOwned(this.staysRepo, data.id, user);

        if (data.allowOverlap !== true) {
            const conflicts = (await this.staysRepo.find()).filter(s => s.id !== stay.id && periodsOverlap(s, values));
            if (conflicts.length > 0) {
                const list = conflicts.map(s => `${s.title} (${formatPeriod(s)})`).join(", ");
                throw new HttpError(409, `L'appartement est déjà pris : ${list}.`);
            }
        }

        Object.assign(stay, values);
        if (isNew) {
            stay.author = user;
        }
        const saved = await this.staysRepo.save(stay);

        logger[LOG_LEVEL](
            isNew
                ? `Lanslevillard : ${saved.title} ${formatPeriod(saved)}, ajouté par ${user.username}`
                : `Lanslevillard : ${saved.title} ${formatPeriod(saved)}, modifié par ${user.username}`,
            { userId: user.id, module: LogModule.lanslevillard }
        );
        return this.stayToJson(saved);
    }

    /** Supprime un séjour (par son auteur ou un admin) ; ce qui y était rattaché redevient sans séjour */
    public async deleteStay(id: number, user: User) {
        const stay = await this.findOwned(this.staysRepo, id, user);
        await this.staysRepo.remove(stay);
        logger[LOG_LEVEL](`Lanslevillard : ${stay.title} ${formatPeriod(stay)}, annulé par ${user.username}`, {
            userId: user.id,
            module: LogModule.lanslevillard
        });
        return { id };
    }

    /**
     * Crée ou modifie (si l'id est renseigné) une chose à prévoir.
     * Tout le monde peut la modifier : n'importe qui peut s'en charger et la cocher.
     */
    public async saveItem(data: any, user: User) {
        const values = parseItem(data);
        let item = new LanslevillardItem();
        if (data.id) {
            item = await this.itemsRepo.findOne({ where: { id: Number(data.id) }, relations: { author: true } });
            if (!item) {
                throw new BadRequestError("Cette ligne n'existe plus.");
            }
        } else {
            item.author = user;
        }

        let stay: LanslevillardStay = null;
        if (data.stayId) {
            stay = await this.staysRepo.findOne({ where: { id: Number(data.stayId) } });
            if (!stay) {
                throw new BadRequestError("Ce séjour n'existe plus.");
            }
        }
        Object.assign(item, values, { stay });
        const saved = await this.itemsRepo.save(item);

        if (!data.id) {
            logger[LOG_LEVEL](`Lanslevillard : « ${saved.label} » ajouté aux choses à prévoir par ${user.username}`, {
                userId: user.id,
                module: LogModule.lanslevillard
            });
        }
        return this.itemToJson(saved);
    }

    /** Supprime une chose à prévoir (par son auteur ou un admin) */
    public async deleteItem(id: number, user: User) {
        await this.itemsRepo.remove(await this.findOwned(this.itemsRepo, id, user));
        return { id };
    }

    /** Récupère une entrée en vérifiant qu'elle existe et que l'utilisateur en est l'auteur (ou admin) */
    private async findOwned<T extends { id: number; author: User }>(repo: Repository<T>, id: any, user: User) {
        const entity = await repo.findOne({ where: { id: Number(id) }, relations: { author: true } } as any);
        if (!entity) {
            throw new BadRequestError("Cette entrée n'existe plus.");
        }
        if (!user.is("admin") && entity.author?.id !== user.id) {
            throw new ForbiddenError("Seul son auteur ou un administrateur peut faire cette modification.");
        }
        return entity;
    }

    private stayToJson({ author, ...stay }: LanslevillardStay) {
        return { ...stay, author: author ? { id: author.id, username: author.username } : null };
    }

    private itemToJson({ author, stay, ...item }: LanslevillardItem) {
        return {
            ...item,
            stayId: stay ? stay.id : null,
            author: author ? { id: author.id, username: author.username } : null
        };
    }
}

export const lanslevillardService = new LanslevillardService();
