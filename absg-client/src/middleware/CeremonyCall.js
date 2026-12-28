import { markRaw } from "vue";

// Nom de la piste audio par laquelle l'animateur diffuse la musique à toute la famille
export const MUSIC_TRACK = "music";

const playable = track => (track?.state === "playable" ? track.persistentTrack ?? track.track ?? null : null);

/**
 * La visio de la cérémonie (Daily.co, cf. absg-core/src/services/CeremonyVisioService.ts).
 * Daily ne connaît que l'identifiant des participants : les noms viennent du site.
 */
export class CeremonyCall {
    /**
     * @param onChange callback(state) appelé à chaque changement
     * @param onDeviceError callback(message) si la caméra ou le micro n'est pas utilisable
     * @param loadDaily charge la bibliothèque Daily (seulement si l'utilisateur rejoint la visio)
     */
    constructor({ onChange, onDeviceError = () => {}, loadDaily = () => import("@daily-co/daily-js") }) {
        this.onChange = onChange;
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
    }

    get state() {
        return markRaw({
            status: this.status,
            people: this.people,
            speaker: this.speaker,
            mic: this.mic && !this.muted,
            cam: this.cam,
            muted: this.muted
        });
    }

    /**
     * @param access { url, token, names } fournis par l'API
     * @param camera vrai pour entrer avec la caméra allumée. Le micro est toujours coupé au départ
     * @return vrai si la visio est rejointe
     */
    async join({ url, token, names }, camera) {
        this.names = names ?? {};
        this.cam = camera;
        this.mic = false;
        this.setStatus("joining");
        let call = null;
        try {
            const { default: Daily } = await this.loadDaily();
            // Parti pendant le chargement
            if (this.status !== "joining") {
                return false;
            }
            call = Daily.createCallObject({
                dailyConfig: { avoidEval: true },
                startVideoOff: !camera,
                startAudioOff: true,
                // Petites vignettes : la plus basse définition suffit, et ménage les téléphones
                sendSettings: { video: "bandwidth-optimized" },
                receiveSettings: { base: { video: { layer: 0 } } }
            });
            this.call = call;
            this.listen(call);
            await call.join({ url, token });
            if (this.call !== call) {
                return false;
            }
            this.setStatus("joined");
            this.shareMusic(this.music);
            return true;
        } catch (err) {
            console.error("Visio impossible à rejoindre", err);
            // Déjà parti, ou déjà signalé par l'événement "error"
            if (!call || this.call === call) {
                this.drop("lost");
            }
            return false;
        }
    }

    listen(call) {
        const refresh = () => this.call === call && this.refresh();
        for (const event of ["joined-meeting", "participant-joined", "participant-updated", "participant-left"]) {
            call.on(event, refresh);
        }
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
            call.on(event, () => this.call === call && this.drop("lost"));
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
            music: p.local ? null : playable(p.tracks?.[MUSIC_TRACK])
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

    drop(status) {
        const { call } = this;
        this.call = null;
        this.sharing = null;
        this.speaker = null;
        this.setStatus(status);
        // Libère aussi la caméra et le micro
        call?.destroy().catch(() => {});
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
