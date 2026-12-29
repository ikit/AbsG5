import { In, Repository } from "typeorm";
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
    private usersRepo: Repository<User> = null;

    public initService() {
        this.staysRepo = getRepository(LanslevillardStay);
        this.itemsRepo = getRepository(LanslevillardItem);
        this.usersRepo = getRepository(User);
    }

    /** Récupère tous les séjours, toutes les choses à prévoir et les personnes qui peuvent s'en charger */
    public async getPlanning() {
        const [stays, items, users] = await Promise.all([
            this.staysRepo.find({ relations: { author: true }, order: { startDate: "ASC", id: "ASC" } }),
            this.itemsRepo.find({ relations: { author: true, assignees: true }, order: { id: "ASC" } }),
            this.usersRepo.find({ where: { isActive: true }, order: { username: "ASC" } })
        ]);
        return {
            stays: stays.map(s => this.stayToJson(s)),
            items: items.map(i => this.itemToJson(i)),
            users: users.map(u => this.userToJson(u))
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

    /** Supprime un séjour (par son auteur ou un admin) */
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
        const { values, assigneeIds } = parseItem(data);
        let item = new LanslevillardItem();
        if (data.id) {
            item = await this.itemsRepo.findOne({ where: { id: Number(data.id) }, relations: { author: true } });
            if (!item) {
                throw new BadRequestError("Cette ligne n'existe plus.");
            }
        } else {
            item.author = user;
        }

        const assignees = assigneeIds.length > 0 ? await this.usersRepo.find({ where: { id: In(assigneeIds) } }) : [];
        if (assignees.length !== assigneeIds.length) {
            throw new BadRequestError("Une des personnes choisies n'existe plus.");
        }
        Object.assign(item, values, { assignees });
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
        return { ...stay, author: this.userToJson(author) };
    }

    private itemToJson({ author, assignees, ...item }: LanslevillardItem) {
        return {
            ...item,
            assignees: (assignees ?? []).map(u => this.userToJson(u)),
            author: this.userToJson(author)
        };
    }

    /** Uniquement l'identifiant et le nom : rien d'autre du compte ne doit sortir */
    private userToJson(user: User) {
        return user ? { id: user.id, username: user.username } : null;
    }
}

export const lanslevillardService = new LanslevillardService();
