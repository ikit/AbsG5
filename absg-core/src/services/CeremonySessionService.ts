import { WebSocket } from "ws";
import { Equal } from "typeorm";
import { getRepository } from "../middleware/database";
import { logger } from "../middleware/logger";
import { checkToken } from "../middleware/userSessionHelpers";
import { User } from "../entities";

/** Messages échangés sur la websocket pour suivre une cérémonie AGPA en direct */
export enum CeremonyMessage {
    // client -> serveur
    join = "ceremonyJoin", // { year, clientId, token }
    leave = "ceremonyLeave",
    take = "ceremonyTake", // un admin prend la main
    give = "ceremonyGive", // { clientId } : le pilote passe la main à un autre admin
    slide = "ceremonySlide", // { slide, hash } : le pilote change de diapo
    ack = "ceremonyAck", // { seq } : l'appareil affiche la diapo n° seq
    launch = "ceremonyLaunch", // { skipVideo } : un admin lance la cérémonie depuis la salle d'attente
    stage = "ceremonyStage", // { stage } : le pilote passe à une autre étape (cf. PILOT_STAGES)
    quiet = "ceremonyQuiet", // { quiet } : la musique du pilote joue, les micros sont coupés
    // serveur -> client
    state = "ceremonyState"
}

/** Étapes d'une cérémonie en direct. Les anciennes cérémonies, que chacun revoit librement, restent à "waiting" */
export type CeremonyStage = "waiting" | "countdown" | "video" | "slides" | "finished";

/** Les étapes que le pilote peut choisir, selon l'étape en cours ("waiting" : retour à la salle d'attente) */
const PILOT_STAGES: Record<CeremonyStage, CeremonyStage[]> = {
    waiting: [],
    countdown: ["waiting"],
    video: ["slides", "waiting"],
    slides: ["finished", "waiting"],
    finished: ["waiting"]
};

/** Un appareil qui suit la cérémonie */
interface Participant {
    clientId: string; // identifiant de la page ouverte (conservé par le client en cas de reconnexion)
    socket: WebSocket;
    userId: number;
    username: string;
    admin: boolean;
    seq: number; // dernière diapo que l'appareil a confirmé afficher
}

interface Pilot {
    clientId: string;
    userId: number;
    username: string;
}

interface CeremonySession {
    year: number;
    participants: Map<string, Participant>;
    pilot: Pilot | null;
    lost: boolean; // le pilote ne répond plus
    lostTimer: NodeJS.Timeout | null;
    slide: number | null; // diapo affichée par le pilote (null tant qu'il n'en a pas envoyé)
    hash: string;
    seq: number; // augmente à chaque changement de diapo
    broadcastTimer: NodeJS.Timeout | null;
    stage: CeremonyStage;
    stageAt: number; // début de l'étape
    stageTimer: NodeJS.Timeout | null; // fin du décompte
    quiet: boolean; // musique en cours : micros coupés
    emptyTimer: NodeJS.Timeout | null; // oubli d'une cérémonie lancée puis désertée
}

export interface CeremonySessionOptions {
    authenticate?: (token: string) => Promise<User | null>;
    pingDelay?: number; // un appareil muet pendant ce délai est considéré comme déconnecté
    lostDelay?: number; // délai de grâce avant de déclarer le pilote perdu (microcoupure, page rechargée)
    releaseDelay?: number; // sans remplaçant pendant ce délai, la cérémonie redevient libre
    broadcastDelay?: number; // regroupement des confirmations des appareils
    countdownDelay?: number; // durée du décompte avant la vidéo d'introduction
    emptyDelay?: number; // sans animateur, une cérémonie dont le dernier appareil est coupé est oubliée après ce délai
}

/** Retrouve l'utilisateur à partir de son jeton de session (mêmes règles que jwtAuthorizationChecker) */
async function userFromToken(token: string): Promise<User | null> {
    try {
        const payload = checkToken(token);
        if (!payload || payload.rescue) {
            return null;
        }
        return await getRepository(User).findOne({ where: { token: Equal(token), isActive: Equal(true) } });
    } catch {
        return null;
    }
}

/**
 * Suivi en direct des cérémonies AGPA : une seule personne pilote les diapos à la fois, les autres suivent.
 * Tout est gardé en mémoire et passe par la websocket (l'API HTTP est limitée en nombre de requêtes).
 */
export class CeremonySessionService {
    private sessions = new Map<number, CeremonySession>();
    // La cérémonie suivie par chaque connexion
    private joined = new Map<WebSocket, { year: number; clientId: string }>();
    // Fin de chaque cérémonie, conservée après le départ de tout le monde
    private finished = new Map<number, number>();
    private alive = new WeakMap<WebSocket, boolean>();
    private options: Required<CeremonySessionOptions>;
    private pingTimer: NodeJS.Timeout | null = null;

    constructor(options: CeremonySessionOptions = {}) {
        this.options = {
            authenticate: userFromToken,
            pingDelay: 5000,
            lostDelay: 5000,
            releaseDelay: 15 * 60 * 1000,
            broadcastDelay: 200,
            countdownDelay: 5000,
            emptyDelay: 30 * 1000,
            ...options
        };
    }

    /** Branche le service sur le serveur websocket */
    initService(wss: { on: (event: "connection", listener: (socket: WebSocket) => void) => unknown }) {
        wss.on("connection", socket => {
            socket.on("message", data => this.onMessage(socket, data.toString()));
            socket.on("close", () => this.disconnect(socket));
            socket.on("pong", () => this.alive.set(socket, true));
            socket.on("error", err => logger.warning(`Websocket en erreur : ${err.message}`));
        });
        this.pingTimer = setInterval(() => this.checkAlive(), this.options.pingDelay);
    }

    stop() {
        clearInterval(this.pingTimer);
        for (const session of this.sessions.values()) {
            this.clearTimers(session);
        }
        this.sessions.clear();
        this.joined.clear();
    }

    private clearTimers(session: CeremonySession) {
        clearTimeout(session.lostTimer);
        clearTimeout(session.broadcastTimer);
        clearTimeout(session.stageTimer);
        clearTimeout(session.emptyTimer);
    }

    /** Heure de fin de la cérémonie, ou null si elle n'a pas été menée à son terme */
    getFinishedAt(year: number): number | null {
        return this.finished.get(year) ?? null;
    }

    /** Une coupure réseau ne ferme pas toujours la connexion : on interroge régulièrement chaque appareil */
    private checkAlive() {
        for (const socket of this.joined.keys()) {
            if (this.alive.get(socket) === false) {
                socket.terminate();
                this.disconnect(socket);
                continue;
            }
            this.alive.set(socket, false);
            socket.ping();
        }
    }

    private async onMessage(socket: WebSocket, data: string) {
        try {
            const { message, payload } = JSON.parse(data) ?? {};
            if (message === CeremonyMessage.join) {
                await this.join(socket, payload);
                return;
            }
            const link = this.joined.get(socket);
            const session = link && this.sessions.get(link.year);
            const participant = session?.participants.get(link.clientId);
            if (!participant) {
                return;
            }
            switch (message) {
                case CeremonyMessage.leave:
                    this.leave(socket);
                    break;
                case CeremonyMessage.take:
                    if (participant.admin) {
                        this.setPilot(session, participant);
                    }
                    break;
                case CeremonyMessage.give:
                    this.give(session, participant, payload);
                    break;
                case CeremonyMessage.slide:
                    this.changeSlide(session, participant, payload);
                    break;
                case CeremonyMessage.launch:
                    this.launch(session, participant, payload);
                    break;
                case CeremonyMessage.stage:
                    if (session.pilot?.clientId === participant.clientId && PILOT_STAGES[session.stage].includes(payload?.stage)) {
                        this.setStage(session, payload.stage);
                        this.broadcast(session);
                    }
                    break;
                case CeremonyMessage.quiet:
                    if (session.pilot?.clientId === participant.clientId && typeof payload?.quiet === "boolean"
                        && payload.quiet !== session.quiet) {
                        session.quiet = payload.quiet;
                        this.broadcast(session);
                    }
                    break;
                case CeremonyMessage.ack:
                    if (Number.isInteger(payload?.seq) && payload.seq <= session.seq) {
                        participant.seq = payload.seq;
                        this.broadcast(session, true);
                    }
                    break;
            }
        } catch (err) {
            logger.warning(`Message de cérémonie ignoré : ${err.message}`);
        }
    }

    private async join(socket: WebSocket, payload: any) {
        const year = payload?.year;
        const clientId = payload?.clientId;
        if (!Number.isInteger(year) || year < 2006 || year > 2100 || typeof payload.token !== "string"
            || typeof clientId !== "string" || !/^[\w-]{8,64}$/.test(clientId)) {
            return;
        }
        const user = await this.options.authenticate(payload.token);
        // La connexion a pu se fermer pendant la vérification
        if (!user || socket.readyState !== WebSocket.OPEN) {
            return;
        }
        this.leave(socket);

        let session = this.sessions.get(year);
        if (!session) {
            session = {
                year, participants: new Map(), pilot: null, lost: false, lostTimer: null,
                slide: null, hash: "-", seq: 0, broadcastTimer: null,
                stage: "waiting", stageAt: Date.now(), stageTimer: null, quiet: false, emptyTimer: null
            };
            this.sessions.set(year, session);
        }
        clearTimeout(session.emptyTimer);
        const former = session.participants.get(clientId);
        if (former && former.userId !== user.id) {
            return;
        }
        if (former) {
            // Même page reconnectée avant que l'ancienne connexion ne soit déclarée perdue
            this.joined.delete(former.socket);
            former.socket.terminate();
        }
        const participant: Participant = {
            clientId, socket, userId: user.id, username: user.username, admin: user.is("admin"), seq: -1
        };
        session.participants.set(clientId, participant);
        this.joined.set(socket, { year, clientId });
        this.alive.set(socket, true);

        // Le pilote revient (reconnexion, ou page rechargée) sans avoir été remplacé : il garde la main
        const { pilot } = session;
        if (pilot && participant.admin && pilot.userId === user.id && (pilot.clientId === clientId || !session.participants.has(pilot.clientId))) {
            this.setPilot(session, participant);
        } else {
            this.broadcast(session);
        }
    }

    /** Départ volontaire : le pilote qui quitte la page rend la main. Si plus personne n'est là, tout repart de zéro */
    private leave(socket: WebSocket) {
        const session = this.remove(socket, true);
        if (session && session.pilot && !session.participants.has(session.pilot.clientId) && !session.lost && !session.lostTimer) {
            this.release(session, true);
        }
    }

    /** Connexion perdue : la place du pilote lui est gardée jusqu'à ce qu'un autre admin la prenne */
    private disconnect(socket: WebSocket) {
        const session = this.remove(socket);
        if (session?.pilot && !session.participants.has(session.pilot.clientId) && !session.lost && !session.lostTimer) {
            session.lostTimer = setTimeout(() => {
                // Page rechargée alors que l'ancienne connexion semblait encore active : le pilote est déjà revenu
                const back = [...session.participants.values()].reverse().find(p => p.admin && p.userId === session.pilot.userId);
                if (back) {
                    this.setPilot(session, back);
                    return;
                }
                session.lost = true;
                // Sa musique s'est arrêtée avec lui : la famille peut se reparler
                session.quiet = false;
                logger.warning(`Cérémonie ${session.year} : ${session.pilot.username} (pilote) ne répond plus`);
                session.lostTimer = setTimeout(() => this.release(session), this.options.releaseDelay);
                this.broadcast(session);
            }, this.options.lostDelay);
        }
    }

    private remove(socket: WebSocket, voluntary = false): CeremonySession | null {
        const link = this.joined.get(socket);
        if (!link) {
            return null;
        }
        this.joined.delete(socket);
        const session = this.sessions.get(link.year);
        session.participants.delete(link.clientId);
        // Une cérémonie sans personne est oubliée, sauf si le pilote est peut-être en train de revenir
        if (session.participants.size === 0 && session.pilot?.clientId !== link.clientId && !session.lostTimer) {
            this.forget(session, voluntary);
            return null;
        }
        this.broadcast(session, true);
        return session;
    }

    /** Ni animateur ni spectateur : la cérémonie est oubliée, après un délai si le dernier appareil a pu perdre le réseau */
    private forget(session: CeremonySession, voluntary: boolean) {
        const drop = () => {
            this.clearTimers(session);
            this.sessions.delete(session.year);
        };
        if (voluntary || session.stage === "waiting") {
            drop();
        } else {
            clearTimeout(session.emptyTimer);
            session.emptyTimer = setTimeout(drop, this.options.emptyDelay);
        }
    }

    /** Lance la cérémonie pour tout le monde : décompte, vidéo d'introduction, puis diapos */
    private launch(session: CeremonySession, participant: Participant, payload: any) {
        const { pilot } = session;
        const free = !pilot || session.lost || pilot.clientId === participant.clientId;
        if (!participant.admin || session.stage !== "waiting" || !free) {
            return;
        }
        logger.info(`Cérémonie ${session.year} : lancée par ${participant.username}`);
        this.setStage(session, "countdown");
        session.stageTimer = setTimeout(() => {
            this.setStage(session, payload?.skipVideo === true ? "slides" : "video");
            this.broadcast(session);
        }, this.options.countdownDelay);
        this.setPilot(session, participant);
    }

    private setStage(session: CeremonySession, stage: CeremonyStage) {
        clearTimeout(session.stageTimer);
        session.stageTimer = null;
        if (stage === "finished") {
            this.finished.set(session.year, Date.now());
        } else {
            // Nouveau départ : le pilote enverra sa diapo en arrivant à l'étape des diapos
            this.finished.delete(session.year);
            session.slide = null;
            session.hash = "-";
        }
        session.stage = stage;
        session.stageAt = Date.now();
        session.quiet = false;
    }

    private setPilot(session: CeremonySession, { clientId, userId, username }: Participant) {
        clearTimeout(session.lostTimer);
        session.lostTimer = null;
        session.lost = false;
        if (session.pilot?.clientId !== clientId) {
            session.quiet = false;
            logger.info(`Cérémonie ${session.year} : ${username} pilote les diapos`);
        }
        session.pilot = { clientId, userId, username };
        this.broadcast(session);
    }

    /** Plus de pilote. Une cérémonie lancée reste où elle en est, en attendant qu'un autre admin prenne la main */
    private release(session: CeremonySession, voluntary = false) {
        clearTimeout(session.lostTimer);
        session.lostTimer = null;
        session.lost = false;
        session.pilot = null;
        session.quiet = false;
        if (session.stage === "waiting") {
            session.slide = null;
            session.hash = "-";
        }
        if (session.participants.size === 0) {
            this.forget(session, voluntary);
            return;
        }
        this.broadcast(session);
    }

    private give(session: CeremonySession, from: Participant, payload: any) {
        const target = session.participants.get(payload?.clientId);
        if (session.pilot?.clientId === from.clientId && target?.admin) {
            this.setPilot(session, target);
        }
    }

    private changeSlide(session: CeremonySession, from: Participant, payload: any) {
        const { slide, hash } = payload ?? {};
        if (session.pilot?.clientId !== from.clientId || !Number.isInteger(slide) || slide < 0 || slide > 9999
            || typeof hash !== "string" || hash.length > 64) {
            return;
        }
        if (slide !== session.slide || hash !== session.hash) {
            session.slide = slide;
            session.hash = hash;
            session.seq++;
        }
        from.seq = session.seq;
        this.broadcast(session);
    }

    /**
     * Envoie l'état de la cérémonie. Seuls les admins reçoivent la liste des participants.
     * @param adminsOnly seul le suivi a changé : envoi différé et regroupé, aux admins uniquement
     */
    private broadcast(session: CeremonySession, adminsOnly = false) {
        if (adminsOnly) {
            session.broadcastTimer ??= setTimeout(() => {
                session.broadcastTimer = null;
                this.send(session, true);
            }, this.options.broadcastDelay);
            return;
        }
        clearTimeout(session.broadcastTimer);
        session.broadcastTimer = null;
        this.send(session, false);
    }

    private send(session: CeremonySession, adminsOnly: boolean) {
        const { year, pilot, lost, slide, hash, seq, stage, quiet } = session;
        const all = [...session.participants.values()];
        // Durée écoulée plutôt qu'une heure : les horloges des appareils ne sont pas toutes justes
        const state = { year, pilot, lost, slide, hash, seq, stage, quiet, elapsed: Date.now() - session.stageAt };
        const forAll = JSON.stringify({ message: CeremonyMessage.state, payload: state });
        const forAdmins = JSON.stringify({
            message: CeremonyMessage.state,
            payload: {
                ...state,
                participants: all.map(p => ({
                    clientId: p.clientId, userId: p.userId, username: p.username, admin: p.admin, synced: slide !== null && p.seq === seq
                }))
            }
        });
        for (const p of all) {
            if (p.socket.readyState === WebSocket.OPEN && (p.admin || !adminsOnly)) {
                p.socket.send(p.admin ? forAdmins : forAll);
            }
        }
    }
}

export const ceremonySessionService = new CeremonySessionService();
