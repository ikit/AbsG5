import { getMetaData } from "../middleware/agpaCommonHelpers";
import { getRepository } from "../middleware/database";
import { logger } from "../middleware/logger";
import { User } from "../entities";

const HOUR = 3600 * 1000;
const DAILY_API = "https://api.daily.co/v1";

export interface CeremonyVisioOptions {
    /** Clé d'accès Daily.co ; sans elle, pas de visio intégrée */
    apiKey?: () => string | undefined;
    /** Lien vers une visio de secours (Jitsi, Meet...), proposé si Daily.co est en panne */
    backupUrl?: () => string | undefined;
    fetch?: typeof fetch;
    now?: () => number;
    /** L'édition en cours et le début de sa cérémonie */
    ceremony?: () => Promise<{ year: number; start: number }>;
    /** Les noms des comptes actifs, par identifiant */
    names?: () => Promise<Record<string, string>>;
}

async function currentCeremony() {
    const { year, boudaries } = await getMetaData();
    return { year, start: new Date(boudaries[3].endDate).getTime() };
}

async function activeUserNames() {
    const users = await getRepository(User).find({ select: { id: true, username: true }, where: { isActive: true } });
    return Object.fromEntries(users.map(u => [`${u.id}`, u.username]));
}

/**
 * Visio de la cérémonie AGPA, hébergée par Daily.co.
 * - La clé d'accès ne quitte pas le serveur : chaque appareil reçoit un jeton personnel et temporaire.
 * - Daily.co ne connaît que l'identifiant des participants : les noms sont ajoutés par le site.
 * - Le temps de visio est facturé au-delà du forfait gratuit : la salle n'est ouverte que le jour de la
 *   cérémonie, et chaque jeton expire (un onglet oublié est déconnecté tout seul).
 */
export class CeremonyVisioService {
    /** Ouverture de la salle avant la cérémonie, fermeture après, et durée maximale d'une connexion */
    static readonly OPEN_BEFORE = HOUR / 2;
    static readonly OPEN_AFTER = 8 * HOUR;
    static readonly MAX_STAY = 5 * HOUR;

    private options: Required<CeremonyVisioOptions>;

    constructor(options: CeremonyVisioOptions = {}) {
        this.options = {
            apiKey: () => process.env.DAILY_API_KEY,
            backupUrl: () => process.env.VISIO_BACKUP_URL,
            fetch: (...args) => fetch(...args),
            now: () => Date.now(),
            ceremony: currentCeremony,
            names: activeUserNames,
            ...options
        };
    }

    /**
     * Indique si la visio est proposée
     * @return enabled : la visio intégrée est configurée ; open : l'utilisateur peut la rejoindre maintenant
     */
    async getStatus(year: number, isAdmin: boolean) {
        const enabled = !!this.options.apiKey();
        const backup = this.options.backupUrl();
        return {
            enabled,
            open: enabled && (await this.isOpen(year, isAdmin)),
            backupUrl: backup && /^https:\/\//.test(backup) ? backup : null
        };
    }

    /**
     * Où en est la cérémonie : ouverture de la salle d'attente, début, et direct en cours ou à venir
     * @param finishedAt heure de fin de la cérémonie (un essai terminé avant l'heure ne compte pas)
     */
    async getLive(year: number, finishedAt: number | null) {
        const { year: current, start } = await this.options.ceremony();
        const now = this.options.now();
        return {
            live: year === current && now <= start + CeremonyVisioService.OPEN_AFTER && !(finishedAt >= start),
            openAt: start - CeremonyVisioService.OPEN_BEFORE,
            start,
            now
        };
    }

    /** Les admins peuvent entrer à tout moment dans la salle de l'édition en cours, pour faire un essai */
    private async isOpen(year: number, isAdmin: boolean) {
        const ceremony = await this.options.ceremony();
        if (year !== ceremony.year) {
            return false;
        }
        const now = this.options.now();
        return isAdmin
            || (now >= ceremony.start - CeremonyVisioService.OPEN_BEFORE && now <= ceremony.start + CeremonyVisioService.OPEN_AFTER);
    }

    /**
     * Donne accès à la salle de l'édition
     * @return de quoi rejoindre la visio, ou null si elle n'est pas ouverte ou ne répond pas
     */
    async join(year: number, userId: number, isAdmin: boolean) {
        if (!(await this.getStatus(year, isAdmin)).open) {
            return null;
        }
        try {
            const name = `agpa-${year}`;
            const [url, token, names] = await Promise.all([
                this.getRoomUrl(name),
                this.createToken(name, userId),
                this.options.names()
            ]);
            return { url, token, names };
        } catch (err) {
            logger.error(`Visio de la cérémonie indisponible : ${err.message}`);
            return null;
        }
    }

    /** La salle de l'édition, créée au premier passage. Privée : on n'y entre qu'avec un jeton */
    private async getRoomUrl(name: string): Promise<string> {
        const existing = await this.call("GET", `/rooms/${name}`);
        if (existing.ok) {
            return existing.data.url;
        }
        // Pas de max_participants : la formule gratuite refuse qu'on le règle, et applique sa propre limite
        let created = await this.call("POST", "/rooms", {
            name,
            privacy: "private",
            properties: {
                start_audio_off: true,
                enable_screenshare: false,
                enable_chat: false,
                geo: "eu-central-1"
            }
        });
        if (created.status === 400) {
            // Un réglage de confort refusé par la formule ne doit pas priver la famille de visio
            logger.warning(`Visio de la cérémonie, réglages refusés : ${created.data?.info ?? created.data?.error ?? ""}`);
            created = await this.call("POST", "/rooms", { name, privacy: "private" });
        }
        if (created.ok) {
            return created.data.url;
        }
        // Deux personnes arrivées en même temps : la salle vient d'être créée par l'autre
        const retry = await this.call("GET", `/rooms/${name}`);
        if (retry.ok) {
            return retry.data.url;
        }
        throw new Error(`création de la salle refusée (${created.status} ${created.data?.info ?? created.data?.error ?? ""})`);
    }

    private async createToken(roomName: string, userId: number): Promise<string> {
        const res = await this.call("POST", "/meeting-tokens", {
            properties: {
                room_name: roomName,
                user_id: `${userId}`,
                exp: Math.floor((this.options.now() + CeremonyVisioService.MAX_STAY) / 1000),
                eject_at_token_exp: true
            }
        });
        if (!res.ok) {
            throw new Error(`création du jeton refusée (${res.status} ${res.data?.info ?? res.data?.error ?? ""})`);
        }
        return res.data.token;
    }

    private async call(method: string, path: string, body?: object) {
        const response = await this.options.fetch(`${DAILY_API}${path}`, {
            method,
            headers: { Authorization: `Bearer ${this.options.apiKey()}`, "Content-Type": "application/json" },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(8000)
        });
        const data: any = await response.json().catch(() => null);
        return { ok: response.ok, status: response.status, data };
    }
}

export const ceremonyVisioService = new CeremonyVisioService();
