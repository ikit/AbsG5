import { markRaw } from "vue";
import { CeremonyNetwork } from "./CeremonyNetwork";

// Nom de la piste audio par laquelle l'animateur diffuse la musique à toute la famille
export const MUSIC_TRACK = "music";

const playable = track => (track?.state === "playable" ? track.persistentTrack ?? track.track ?? null : null);

// Petites vignettes : une seule définition, la plus basse, pour laisser du débit au son et ménager les téléphones.
// Sans startBitrate, chaque caméra démarrerait à 1 Mb/s
const VIDEO_SENT = {
    maxQuality: "low",
    encodings: { low: { maxBitrate: 150000, maxFramerate: 15, scaleResolutionDownBy: 4 } },
    startBitrate: 150000
};
const INITIAL_RECEIVE_BITRATE = 300000;

// Son seul : les voix, et la musique de l'animateur (piste "custom")
const SOUND_ONLY = { audio: true, video: false, screenVideo: false, screenAudio: false, custom: true };
const EVERYTHING = { audio: true, video: true, screenVideo: true, screenAudio: true, custom: true };

const JOIN_TIMEOUT = 30000;
const CLOSE_TIMEOUT = 3000;

// Coupures dues au réseau : on peut tenter de revenir tout seul
export const NETWORK_LOSSES = ["connection-error", "timeout"];

// Fermeture en cours de l'ancienne visio : Daily n'accepte pas deux visios à la fois
let closing = null;

/**
 * La visio de la cérémonie (Daily.co, cf. absg-core/src/services/CeremonyVisioService.ts).
 * Daily ne connaît que l'identifiant des participants : les noms viennent du site.
 */
export class CeremonyCall {
    /**
     * @param onChange callback(state) appelé à chaque changement
     * @param onDeviceError callback(message) si la caméra ou le micro n'est pas utilisable
     * @param onLost callback(cause) quand la visio est coupée (cf. NETWORK_LOSSES), sans que l'utilisateur l'ait demandé
     * @param loadDaily charge la bibliothèque Daily (seulement si l'utilisateur rejoint la visio)
     */
    constructor({ onChange, onDeviceError = () => {}, onLost = () => {}, loadDaily = () => import("@daily-co/daily-js") }) {
        this.onChange = onChange;
        this.onLost = onLost;
        this.onDeviceError = onDeviceError;
        this.loadDaily = loadDaily;
        this.status = "idle"; // idle | joining | joined | lost
        this.people = [];
        this.speaker = null;
        this.mic = false; // ce que l'utilisateur a choisi
        this.cam = false;
        this.muted = false; // micro coupé d'office pendant la musique
        this.music = null; // piste audio diffusée par l'animateur
        this.names = {};
        this.call = null;
        this.audioOnly = false; // son seul : aucune vidéo, ni reçue ni envoyée
        this.camBefore = false; // caméra à rallumer en quittant le son seul
        this.published = null;
        this.network = new CeremonyNetwork(() => {
            this.publish();
            this.refresh();
        });
    }

    get state() {
        return markRaw({
            status: this.status,
            people: this.people,
            speaker: this.speaker,
            mic: this.mic && !this.muted,
            cam: this.cam,
            muted: this.muted,
            net: this.network.level,
            audioOnly: this.audioOnly
        });
    }

    /**
     * @param access { url, token, names } fournis par l'API
     * @param camera vrai pour entrer avec la caméra allumée. Le micro est toujours coupé au départ
     * @param audioOnly vrai pour entrer en son seul ; la caméra ne s'allumera qu'en le quittant
     * @return vrai si la visio est rejointe
     */
    async join({ url, token, names }, camera, audioOnly = false) {
        this.names = names ?? {};
        this.audioOnly = audioOnly;
        this.camBefore = camera;
        this.cam = camera && !audioOnly;
        this.mic = false;
        this.setStatus("joining");
        let call = null;
        const timeout = setTimeout(() => this.status === "joining" && this.drop("lost", "timeout"), JOIN_TIMEOUT);
        try {
            const { default: Daily } = await this.loadDaily();
            if (closing) {
                await Promise.race([closing, new Promise(resolve => setTimeout(resolve, CLOSE_TIMEOUT))]);
            }
            // Parti pendant le chargement
            if (this.status !== "joining") {
                return false;
            }
            call = Daily.createCallObject({
                dailyConfig: { avoidEval: true },
                // Seulement si l'ancienne visio tarde trop à se fermer
                allowMultipleCallInstances: !!closing,
                startVideoOff: !this.cam,
                startAudioOff: true,
                subscribeToTracksAutomatically: !audioOnly,
                sendSettings: { video: VIDEO_SENT },
                receiveSettings: { initialReceiveBitrate: INITIAL_RECEIVE_BITRATE, base: { video: { layer: 0 } } }
            });
            this.call = call;
            this.listen(call);
            await call.join({ url, token });
            if (this.call !== call) {
                return false;
            }
            this.setStatus("joined");
            if (audioOnly) {
                this.subscribe(SOUND_ONLY);
            }
            this.publish();
            this.shareMusic(this.music);
            return true;
        } catch (err) {
            console.error("Visio impossible à rejoindre", err);
            // Déjà parti, ou déjà signalé par l'événement "error"
            if (!call || this.call === call) {
                this.drop("lost", err?.type ?? err?.error?.type ?? (call ? null : "connection-error"));
            }
            return false;
        } finally {
            clearTimeout(timeout);
        }
    }

    listen(call) {
        const refresh = () => this.call === call && this.refresh();
        for (const event of ["joined-meeting", "participant-updated", "participant-left"]) {
            call.on(event, refresh);
        }
        call.on("participant-joined", e => {
            refresh();
            // En son seul, rien n'est reçu d'office : on s'abonne au son de ceux qui arrivent
            if (this.call === call && this.audioOnly && e?.participant && !e.participant.local) {
                this.subscribe(SOUND_ONLY, [e.participant.session_id]);
            }
        });
        call.on("network-quality-change", e => this.call === call && this.network.quality(e?.networkState ?? e?.threshold));
        call.on("network-connection", e => this.call === call && this.network.connection(e?.event));
        call.on("active-speaker-change", e => {
            this.speaker = e?.activeSpeaker?.peerId ?? null;
            refresh();
        });
        call.on("camera-error", e => {
            if (this.call !== call) {
                return;
            }
            const media = e?.error?.blockedMedia ?? e?.error?.missingMedia ?? ["video"];
            if (media.includes("video")) {
                this.cam = false;
            }
            if (media.includes("audio")) {
                this.mic = false;
            }
            this.onDeviceError(e?.error?.type === "permissions"
                ? "Votre appareil bloque la caméra ou le micro. Autorisez-les dans les réglages du navigateur."
                : "Caméra ou micro introuvable, ou déjà utilisé par une autre application.");
            this.refresh();
        });
        // Coupure définitive (Daily se reconnecte seul après une coupure courte), ou jeton expiré
        for (const event of ["error", "left-meeting"]) {
            call.on(event, e => this.call === call && this.drop("lost", e?.error?.type));
        }
    }

    refresh() {
        this.people = Object.values(this.call?.participants() ?? {}).map(p => ({
            id: p.local ? "local" : p.session_id,
            sessionId: p.session_id,
            userId: Number(p.user_id),
            local: !!p.local,
            name: p.local ? "Vous" : this.names[p.user_id] ?? "Invité",
            video: playable(p.tracks?.video),
            audio: p.local ? null : playable(p.tracks?.audio),
            music: p.local ? null : playable(p.tracks?.[MUSIC_TRACK]),
            // Publiés par chaque appareil (cf. publish)
            net: p.local ? this.network.level : p.userData?.net ?? "good",
            audioOnly: p.local ? this.audioOnly : p.userData?.audioOnly === true
        }));
        this.onChange(this.state);
    }

    setStatus(status) {
        this.status = status;
        this.refresh();
    }

    setMic(on) {
        this.mic = on;
        this.applyMic();
    }

    setCam(on) {
        this.cam = on;
        this.call?.setLocalVideo(on);
        this.refresh();
    }

    /**
     * Son seul, pour les connexions faibles : plus aucune vidéo, ni reçue ni envoyée. Les voix et la musique restent.
     * En le quittant, la caméra revient comme elle était
     */
    setAudioOnly(on) {
        if (on === this.audioOnly || this.status !== "joined") {
            return;
        }
        this.audioOnly = on;
        if (on) {
            this.camBefore = this.cam;
        }
        this.cam = !on && this.camBefore;
        this.call.setLocalVideo(this.cam);
        if (on) {
            this.call.setSubscribeToTracksAutomatically(false);
            this.subscribe(SOUND_ONLY);
        } else {
            // Dans cet ordre : Daily refuse les réglages par personne une fois l'abonnement automatique rétabli
            this.subscribe(EVERYTHING);
            this.call.setSubscribeToTracksAutomatically(true);
        }
        this.publish();
        this.refresh();
    }

    /** Choisit ce qu'on reçoit des autres participants (tous par défaut) */
    subscribe(tracks, ids = this.people.filter(p => !p.local).map(p => p.sessionId)) {
        if (ids.length) {
            this.call.updateParticipants(Object.fromEntries(ids.map(id => [id, { setSubscribedTracks: tracks }])));
        }
    }

    /** Fait connaître aux autres la qualité de notre connexion */
    publish() {
        const data = { net: this.network.level, audioOnly: this.audioOnly };
        const key = JSON.stringify(data);
        if (this.status === "joined" && key !== this.published) {
            this.published = key;
            this.call.setUserData(data).catch(err => console.warn("Qualité de connexion non transmise", err));
        }
    }

    /** Coupe le micro pendant la musique ; il revient ensuite dans l'état choisi par l'utilisateur */
    setMuted(muted) {
        if (muted !== this.muted) {
            this.muted = muted;
            this.applyMic();
        }
    }

    applyMic() {
        if (this.status === "joined") {
            this.call.setLocalAudio(this.mic && !this.muted);
        }
        this.refresh();
    }

    /**
     * Diffuse la musique de la cérémonie aux participants
     * @param track la piste audio à diffuser, ou null pour arrêter
     */
    async shareMusic(track) {
        const former = this.sharing;
        this.music = track;
        if (this.status !== "joined" || track === (former ?? null)) {
            return;
        }
        this.sharing = track;
        try {
            if (track) {
                await this.call.startCustomTrack({ track, trackName: MUSIC_TRACK, mode: "music", ignoreAudioLevel: true });
            } else {
                await this.call.stopCustomTrack(MUSIC_TRACK);
            }
        } catch (err) {
            console.error("Diffusion de la musique impossible", err);
            this.sharing = null;
        }
    }

    leave() {
        this.drop("idle");
    }

    /** @param cause raison de la coupure, si elle est connue */
    drop(status, cause = null) {
        const { call } = this;
        this.network.stop();
        this.call = null;
        this.sharing = null;
        this.speaker = null;
        this.setStatus(status);
        // Libère aussi la caméra et le micro
        if (call) {
            const closed = Promise.all([closing, call.destroy().catch(() => {})]).then(() => {
                if (closing === closed) {
                    closing = null;
                }
            });
            closing = closed;
        }
        if (status === "lost") {
            this.onLost(cause);
        }
    }
}

/**
 * Les vignettes à afficher : l'animateur d'abord, puis les derniers à avoir parlé, et soi-même en dernier
 * @param people les participants à la visio
 * @param pilotId identifiant de l'utilisateur qui anime
 * @param recent id des derniers à avoir parlé, du plus récent au plus ancien
 * @param max nombre de vignettes
 */
export function visibleFaces(people, pilotId, recent, max) {
    const self = people.find(p => p.local);
    const pilot = people.find(p => p.userId === pilotId && !p.local);
    const rank = p => {
        const i = recent.indexOf(p.id);
        return i < 0 ? recent.length + (p.video ? 0 : 1) : i;
    };
    const others = people.filter(p => p !== self && p !== pilot).sort((a, b) => rank(a) - rank(b));
    const room = max - (pilot ? 1 : 0) - (self ? 1 : 0);
    return [pilot, ...others.slice(0, Math.max(0, room)), self].filter(Boolean);
}
