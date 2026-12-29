// Suivi en direct d'une cérémonie AGPA (cf. absg-core/src/services/CeremonySessionService.ts) :
// un seul admin pilote les diapos à la fois, les autres appareils suivent.

const NO_SESSION = {
    pilot: null, lost: false, slide: null, hash: "-", seq: 0, participants: [], stage: "waiting", elapsed: 0, quiet: false
};

const newClientId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");

export class CeremonySession {
    /**
     * @param year l'édition suivie
     * @param token le jeton de session de l'utilisateur
     * @param onState callback(state, former) appelé à chaque changement ; state.online est faux si la liaison est coupée
     */
    constructor({ year, token, onState }) {
        this.year = year;
        this.token = token;
        this.onState = onState;
        this.clientId = newClientId();
        this.state = { ...NO_SESSION, stageAt: 0, online: false };
        this.onOpen = () => this.join();
        this.onClose = () => this.update({ online: false });
        this.onMessage = event => {
            const { message, payload } = event.detail ?? {};
            if (message === "ceremonyState" && payload?.year === this.year) {
                // Début de l'étape en cours, à l'horloge de cet appareil
                const stageAt = performance.now() - (payload.elapsed ?? 0);
                this.update({ ...NO_SESSION, ...payload, stageAt, online: true });
            }
        };
    }

    start() {
        window.addEventListener("ws-open", this.onOpen);
        window.addEventListener("ws-close", this.onClose);
        window.addEventListener("ws-message", this.onMessage);
        this.join();
    }

    stop() {
        window.removeEventListener("ws-open", this.onOpen);
        window.removeEventListener("ws-close", this.onClose);
        window.removeEventListener("ws-message", this.onMessage);
        this.send("ceremonyLeave");
    }

    /** Vrai si c'est cet appareil qui pilote */
    get isPilot() {
        return this.state.pilot?.clientId === this.clientId;
    }

    join() {
        this.send("ceremonyJoin", { year: this.year, clientId: this.clientId, token: this.token });
    }

    take() {
        this.send("ceremonyTake");
    }

    give(clientId) {
        this.send("ceremonyGive", { clientId });
    }

    sendSlide(slide, hash) {
        this.send("ceremonySlide", { slide, hash });
    }

    /** Lance la cérémonie pour tout le monde */
    launch(skipVideo) {
        this.send("ceremonyLaunch", { skipVideo });
    }

    /** Passe à une autre étape : "slides", "finished", ou "waiting" pour revenir à la salle d'attente */
    sendStage(stage) {
        this.send("ceremonyStage", { stage });
    }

    /** Coupe les micros de tout le monde pendant la musique, ou les rend */
    sendQuiet(quiet) {
        this.send("ceremonyQuiet", { quiet });
    }

    /** Confirme que la diapo courante du pilote est affichée sur cet appareil */
    ack() {
        this.send("ceremonyAck", { seq: this.state.seq });
    }

    update(changes) {
        const former = this.state;
        this.state = { ...former, ...changes };
        this.onState(this.state, former);
    }

    send(message, payload = {}) {
        const socket = window.$socket;
        if (socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ message, payload }));
        }
    }
}
