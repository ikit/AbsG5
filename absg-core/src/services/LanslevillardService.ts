import { Repository } from "typeorm";
import { BadRequestError, ForbiddenError, HttpError } from "routing-controllers";
import { getRepository } from "../middleware/database";
import { logger } from "../middleware/logger";
import {
    LANSLEVILLARD_PREVIEW_USERS, formatPeriod, parseInventoryItem, parseMemo, parseStay, periodsOverlap
} from "../middleware/lanslevillardHelper";
import { LanslevillardInventoryItem, LanslevillardMemo, LanslevillardStay, LogModule, User } from "../entities";

/** « notice » prévient toute la famille ; pendant la validation, « info » ne fait que garder une trace */
const LOG_LEVEL = LANSLEVILLARD_PREVIEW_USERS ? "info" : "notice";

/** Appartement de Lanslevillard : planning, mémos et inventaire */
class LanslevillardService {
    private staysRepo: Repository<LanslevillardStay> = null;
    private memosRepo: Repository<LanslevillardMemo> = null;
    private inventoryRepo: Repository<LanslevillardInventoryItem> = null;

    public initService() {
        this.staysRepo = getRepository(LanslevillardStay);
        this.memosRepo = getRepository(LanslevillardMemo);
        this.inventoryRepo = getRepository(LanslevillardInventoryItem);
    }

    /** Récupère tout ce qui concerne l'appartement */
    public async getPlanning() {
        const [stays, memos, inventory] = await Promise.all([
            this.staysRepo.find({ relations: { author: true }, order: { startDate: "ASC", id: "ASC" } }),
            this.memosRepo.find({ relations: { author: true }, order: { date: "ASC", id: "ASC" } }),
            this.inventoryRepo.find({ relations: { author: true }, order: { label: "ASC", id: "ASC" } })
        ]);
        return {
            stays: stays.map(s => this.withAuthor(s)),
            memos: memos.map(m => this.withAuthor(m)),
            inventory: inventory.map(i => this.withAuthor(i))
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
        return this.withAuthor(saved);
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
     * Crée ou modifie (si l'id est renseigné) un mémo.
     * Tout le monde peut le modifier : n'importe qui peut le compléter ou s'en charger.
     */
    public async saveMemo(data: any, user: User) {
        const values = parseMemo(data);
        let memo = new LanslevillardMemo();
        if (data.id) {
            memo = await this.memosRepo.findOne({ where: { id: Number(data.id) }, relations: { author: true } });
            if (!memo) {
                throw new BadRequestError("Ce mémo n'existe plus.");
            }
        } else {
            memo.author = user;
        }
        const saved = await this.memosRepo.save(Object.assign(memo, values));

        if (!data.id) {
            const extract = saved.text.length > 80 ? `${saved.text.substring(0, 80)}…` : saved.text;
            const day = formatPeriod({ startDate: saved.date, endDate: saved.date });
            logger[LOG_LEVEL](`Lanslevillard : mémo « ${extract} » ajouté ${day} par ${user.username}`, {
                userId: user.id,
                module: LogModule.lanslevillard
            });
        }
        return this.withAuthor(saved);
    }

    /** Supprime un mémo (par son auteur ou un admin) */
    public async deleteMemo(id: number, user: User) {
        await this.memosRepo.remove(await this.findOwned(this.memosRepo, id, user));
        return { id };
    }

    /**
     * Crée ou modifie (si l'id est renseigné) un élément de l'inventaire.
     * Tout le monde peut le modifier : celui qui est sur place met à jour l'état.
     */
    public async saveInventoryItem(data: any, user: User) {
        const values = parseInventoryItem(data);
        let item = new LanslevillardInventoryItem();
        if (data.id) {
            item = await this.inventoryRepo.findOne({ where: { id: Number(data.id) }, relations: { author: true } });
            if (!item) {
                throw new BadRequestError("Cet élément n'existe plus.");
            }
        } else {
            item.author = user;
        }
        return this.withAuthor(await this.inventoryRepo.save(Object.assign(item, values)));
    }

    /** Supprime un élément de l'inventaire (par son auteur ou un admin) */
    public async deleteInventoryItem(id: number, user: User) {
        await this.inventoryRepo.remove(await this.findOwned(this.inventoryRepo, id, user));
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

    private withAuthor<T extends { author: User }>({ author, ...entity }: T) {
        return { ...entity, author: this.userToJson(author) };
    }

    /** Uniquement l'identifiant et le nom : rien d'autre du compte ne doit sortir */
    private userToJson(user: User) {
        return user ? { id: user.id, username: user.username } : null;
    }
}

export const lanslevillardService = new LanslevillardService();
