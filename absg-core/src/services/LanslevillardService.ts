import { In, Repository } from "typeorm";
import { BadRequestError, ForbiddenError, HttpError } from "routing-controllers";
import { getRepository } from "../middleware/database";
import { logger } from "../middleware/logger";
import {
    LANSLEVILLARD_PREVIEW_USERS, formatCents, formatPeriod, parseContribution, parseExpense, parseInventoryItem, parseItem,
    parseStay, periodsOverlap
} from "../middleware/lanslevillardHelper";
import {
    LanslevillardContribution, LanslevillardExpense, LanslevillardInventoryItem, LanslevillardItem, LanslevillardStay,
    LogModule, User
} from "../entities";

/** « notice » prévient toute la famille ; pendant la validation, « info » ne fait que garder une trace */
const LOG_LEVEL = LANSLEVILLARD_PREVIEW_USERS ? "info" : "notice";

/** Appartement de Lanslevillard : planning, choses à prévoir, inventaire et finances */
class LanslevillardService {
    private staysRepo: Repository<LanslevillardStay> = null;
    private itemsRepo: Repository<LanslevillardItem> = null;
    private usersRepo: Repository<User> = null;
    private inventoryRepo: Repository<LanslevillardInventoryItem> = null;
    private expensesRepo: Repository<LanslevillardExpense> = null;
    private contributionsRepo: Repository<LanslevillardContribution> = null;

    public initService() {
        this.staysRepo = getRepository(LanslevillardStay);
        this.itemsRepo = getRepository(LanslevillardItem);
        this.usersRepo = getRepository(User);
        this.inventoryRepo = getRepository(LanslevillardInventoryItem);
        this.expensesRepo = getRepository(LanslevillardExpense);
        this.contributionsRepo = getRepository(LanslevillardContribution);
    }

    /** Récupère tout ce qui concerne l'appartement, et les personnes qui peuvent être désignées */
    public async getPlanning() {
        const [stays, items, users, inventory, expenses, contributions] = await Promise.all([
            this.staysRepo.find({ relations: { author: true }, order: { startDate: "ASC", id: "ASC" } }),
            this.itemsRepo.find({ relations: { author: true, assignees: true }, order: { id: "ASC" } }),
            this.usersRepo.find({ where: { isActive: true }, order: { username: "ASC" } }),
            this.inventoryRepo.find({ relations: { author: true }, order: { label: "ASC", id: "ASC" } }),
            this.expensesRepo.find({ relations: { author: true }, order: { id: "ASC" } }),
            this.contributionsRepo.find({
                relations: { author: true, user: true, expense: true },
                order: { date: "ASC", id: "ASC" }
            })
        ]);
        return {
            stays: stays.map(s => this.withAuthor(s)),
            items: items.map(i => this.itemToJson(i)),
            users: users.map(u => this.userToJson(u)),
            inventory: inventory.map(i => this.withAuthor(i)),
            expenses: expenses.map(e => this.withAuthor(e)),
            contributions: contributions.map(c => this.contributionToJson(c))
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

    /** Crée ou modifie (par son auteur ou un admin) une dépense à couvrir */
    public async saveExpense(data: any, user: User) {
        const values = parseExpense(data);
        const isNew = !data.id;
        const expense = isNew ? new LanslevillardExpense() : await this.findOwned(this.expensesRepo, data.id, user);
        Object.assign(expense, values);
        if (isNew) {
            expense.author = user;
        }
        const saved = await this.expensesRepo.save(expense);
        logger[LOG_LEVEL](
            `Lanslevillard : dépense « ${saved.label} » de ${formatCents(saved.amountCents)} ${
                isNew ? "ajoutée" : "modifiée"
            } par ${user.username}`,
            { userId: user.id, module: LogModule.lanslevillard }
        );
        return this.withAuthor(saved);
    }

    /** Supprime une dépense (par son auteur ou un admin) ; ce qui a été versé pour elle reste dans le pot */
    public async deleteExpense(id: number, user: User) {
        const expense = await this.findOwned(this.expensesRepo, id, user);
        await this.expensesRepo.remove(expense);
        this.traceFinance(`dépense « ${expense.label} » de ${formatCents(expense.amountCents)} supprimée`, user);
        return { id };
    }

    /** Crée ou modifie une participation au pot commun */
    public async saveContribution(data: any, user: User) {
        const { values, userId, expenseId } = parseContribution(data);
        const isNew = !data.id;
        const contribution = isNew ? new LanslevillardContribution() : await this.findContribution(data.id, user);

        const contributor = await this.usersRepo.findOne({ where: { id: userId } });
        if (!contributor) {
            throw new BadRequestError("Cette personne n'existe plus.");
        }
        const expense = expenseId ? await this.expensesRepo.findOne({ where: { id: expenseId } }) : null;
        if (expenseId && !expense) {
            throw new BadRequestError("Cette dépense n'existe plus.");
        }
        Object.assign(contribution, values, { user: contributor, expense });
        if (isNew) {
            contribution.author = user;
        }
        const saved = await this.contributionsRepo.save(contribution);
        this.traceFinance(
            `${formatCents(saved.amountCents)} de ${contributor.username} pour ${expense ? `« ${expense.label} »` : "le pot"}, ${
                isNew ? "ajoutés" : "modifiés"
            }`,
            user
        );
        return this.contributionToJson(saved);
    }

    /** Supprime une participation au pot commun */
    public async deleteContribution(id: number, user: User) {
        const contribution = await this.findContribution(id, user);
        await this.contributionsRepo.remove(contribution);
        this.traceFinance(
            `${formatCents(contribution.amountCents)} de ${contribution.user?.username} retirés du pot`,
            user
        );
        return { id };
    }

    /** Une participation se modifie par la personne concernée, celle qui l'a saisie, ou un admin */
    private async findContribution(id: any, user: User) {
        const contribution = await this.contributionsRepo.findOne({
            where: { id: Number(id) },
            relations: { author: true, user: true }
        });
        if (!contribution) {
            throw new BadRequestError("Cette participation n'existe plus.");
        }
        if (!user.is("admin") && contribution.author?.id !== user.id && contribution.user?.id !== user.id) {
            throw new ForbiddenError("Seule la personne concernée ou un administrateur peut faire cette modification.");
        }
        return contribution;
    }

    /** Garde une trace des mouvements d'argent dans les journaux, sans notifier la famille */
    private traceFinance(message: string, user: User) {
        logger.info(`Lanslevillard : ${message} par ${user.username}`, {
            userId: user.id,
            module: LogModule.lanslevillard
        });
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

    private contributionToJson({ author, user, expense, ...contribution }: LanslevillardContribution) {
        return {
            ...contribution,
            expenseId: expense ? expense.id : null,
            user: this.userToJson(user),
            author: this.userToJson(author)
        };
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
