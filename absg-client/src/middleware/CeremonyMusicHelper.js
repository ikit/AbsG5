import { padNumber } from './CommonHelper';

// Découpage de la musique du palmarès "Meilleur photographe" (cf. ABSG_FILES/agpa/final.json)
// La version "synced" (repères recalés sur les temps forts par tools/agpa/snap_cues.py) est prioritaire
const CUES_URLS = ["/files/agpa/final.synced.json", "/files/agpa/final.json"];

/**
 * Charge le découpage de la musique
 * @return le découpage, ou null si aucun fichier n'est disponible
 */
export async function loadMusicCues() {
    for (const url of CUES_URLS) {
        try {
            const response = await fetch(url);
            if (response.ok) {
                return await response.json();
            }
        } catch {
            // On essaye le fichier suivant
        }
    }
    return null;
}

// Retourne le temps fort le plus proche de t (dans la limite de maxDelta secondes)
function snapToBeat(t, beats, maxDelta = 0.5) {
    if (!Array.isArray(beats) || beats.length === 0) {
        return t;
    }
    const best = beats.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
    return Math.abs(best - t) <= maxDelta ? best : t;
}

/**
 * Disposition en pêle-mêle des tuiles sur le slide (taille logique reveal.js : 960x700).
 * Les tuiles débordent un peu de leur cellule pour se chevaucher ; les lignes impaires sont décalées.
 * L'empilement (z) met les lignes du haut et les tuiles de droite au-dessus,
 * pour que le bandeau de l'auteur (en bas à gauche de chaque tuile) ne soit jamais recouvert.
 * @param count nombre de tuiles
 * @return liste de { x, y, w, h, z } (en px, coin supérieur gauche), dans un ordre aléatoire
 */
export function layoutMosaic(count, width = 960, height = 700, padding = 10) {
    if (count === 0) {
        return [];
    }
    // Nombre de lignes choisi pour des cellules au format photo (4:3)
    const rows = Math.max(1, Math.round(Math.sqrt(count * (height / width) * (4 / 3))));
    const cols = Math.ceil(count / rows);
    const cellW = (width - 2 * padding) / cols;
    const cellH = (height - 2 * padding) / rows;
    // Tuiles plus grandes que leur cellule (chevauchement), format borné entre 1:1 et 3:2
    let w = Math.min(cellW * 1.3, width * 0.6);
    let h = Math.min(cellH * 1.12, height * 0.6);
    w = Math.min(w, h * 1.5);
    h = Math.min(h, w);
    const cells = [];
    for (let row = 0; row < rows; row++) {
        // Tuiles réparties équitablement entre les lignes, chaque ligne centrée
        const inRow = Math.floor(count / rows) + (row < count % rows ? 1 : 0);
        const shift = (cols - inRow) * cellW / 2 + (row % 2 ? cellW / 6 : -cellW / 6);
        for (let col = 0; col < inRow; col++) {
            const cx = padding + shift + (col + 0.5) * cellW + (Math.random() - 0.5) * cellW * 0.15;
            const cy = padding + (row + 0.5) * cellH + (Math.random() - 0.5) * cellH * 0.15;
            cells.push({
                x: Math.min(Math.max(cx - w / 2, 0), width - w),
                y: Math.min(Math.max(cy - h / 2, 0), height - h),
                w,
                h,
                z: (rows - row) * 100 + col
            });
        }
    }
    return cells.sort(() => Math.random() - 0.5);
}

const avatarUrl = userId => `/files/avatars/${padNumber(userId, 3)}.png`;
const photoUrl = (year, photo) => `/files/agpa/${year}/mini/${photo.filename}`;
const RANK_LABELS = { 1: "1re place", 2: "2e place", 3: "3e place" };

/**
 * Construit les slides de la séquence musicale du palmarès "Meilleur photographe".
 * Chaque slide porte son repère `cue` (en secondes depuis le début de la musique).
 * @param cues le découpage de la musique
 * @param data les données de la cérémonie
 * @return { slides, endTime, audioUrl }
 */
export function buildMusicSlides(cues, data) {
    const year = data.year;
    const sections = Object.fromEntries(cues.sections.map(s => [s.id, s]));
    const [thanks, mosaic] = sections.remerciements.subsections;
    const slides = [];

    // Remerciements : tous les photographes ensemble
    slides.push({
        type: "bpThanks",
        cue: thanks.start_seconds,
        users: [...data.authors].sort(() => Math.random() - 0.5).map(e => ({ ...e, avatar: avatarUrl(e.userId) })),
        // Les avatars arrivent une fois le titre apparu (cf. animation bp-fade)
        avatarsDelay: 4
    });

    // Pêle-mêle : la meilleure photo de chaque autre participant, apparition calée sur les temps forts
    const others = [...data.otherParticipants].sort(() => Math.random() - 0.5);
    // Les tuiles apparaissent (animation CSS) avec un délai relatif à l'arrivée sur le slide
    const span = (mosaic.end_seconds - mosaic.start_seconds) * 0.85;
    const layout = layoutMosaic(others.length);
    slides.push({
        type: "bpMosaic",
        cue: mosaic.start_seconds,
        tiles: others.map((p, idx) => ({
            ...layout[idx],
            userId: p.userId,
            username: p.username,
            avatar: avatarUrl(p.userId),
            url: photoUrl(year, p.photo),
            rotation: Math.round(Math.random() * 8 - 4),
            delay: snapToBeat(mosaic.start_seconds + (idx + 0.5) * span / others.length, cues.beats, 0.3)
                - mosaic.start_seconds
        }))
    });

    // Podium : du 3e au 1er
    for (const rank of [3, 2, 1]) {
        const section = cues.sections.find(s => s.rank === rank);
        const author = data.bestPhotographers.find(a => a.rank === rank);
        if (!section || !author) {
            continue;
        }
        const base = { username: author.username, avatar: avatarUrl(author.userId), award: `/img/agpa/cupesMaxi/cx1-${author.award}.png`, rank };
        slides.push({
            type: "bpAnnounce",
            transition: "zoom",
            cue: section.announcement.start_seconds,
            label: RANK_LABELS[rank],
            ...base
        });

        // De la moins bonne à la meilleure
        const photos = author.photos.slice(0, section.photo_count).reverse();
        let times = section.photos.map(p => p.start_seconds);
        if (photos.length < times.length && photos.length > 0) {
            // Moins de photos que prévu : on répartit le temps de la section
            const start = times[0];
            const duration = (section.end_seconds - start) / photos.length;
            times = photos.map((_, idx) => start + idx * duration);
        }
        photos.forEach((photo, idx) => {
            slides.push({ type: "bpPhoto", cue: times[idx], url: photoUrl(year, photo), title: photo.title, ...base });
        });
    }

    // Podium récapitulatif
    slides.push({
        type: "bpPodium",
        cue: sections.conclusion.start_seconds,
        podium: [2, 1, 3]
            .map(rank => data.bestPhotographers.find(a => a.rank === rank))
            .filter(Boolean)
            .map(a => ({ ...a, avatar: avatarUrl(a.userId), award: `/img/agpa/cupesMaxi/cx1-${a.award}.png` }))
    });

    const last = cues.sections[cues.sections.length - 1];
    return {
        slides,
        endTime: last.end_seconds ?? cues.audio_duration_seconds,
        audioUrl: `/files/agpa/${cues.audio_file}`
    };
}

/**
 * Joue la musique et déclenche les slides sur les repères.
 * L'horloge de référence est audio.currentTime : pas de dérive, recalage automatique après une pause.
 */
export class MusicSequence {
    /**
     * @param audioUrl url de la musique
     * @param cues liste des repères (en secondes), un par slide, dans l'ordre
     * @param endTime fin de la séquence (en secondes)
     * @param onCue callback(idx) appelé quand on change de slide
     * @param onEnd callback appelé à la fin de la séquence
     */
    constructor({ audioUrl, cues, endTime, onCue, onEnd }) {
        this.audio = new Audio(audioUrl);
        this.audio.preload = "auto";
        this.cues = cues;
        this.endTime = endTime;
        this.onCue = onCue;
        this.onEnd = onEnd;
        this.currentIdx = -1;
        this.playing = false;
        this.raf = null;
        this.audio.addEventListener("ended", () => this.finish());
    }

    start() {
        this.audio.currentTime = 0;
        this.audio.volume = 1;
        this.currentIdx = -1;
        this.playing = true;
        this.audio.play().catch(err => console.error("Lecture de la musique impossible", err));
        this.loop();
    }

    togglePause() {
        if (!this.playing) {
            return;
        }
        if (this.audio.paused) {
            this.audio.play();
        } else {
            this.audio.pause();
        }
    }

    loop() {
        if (!this.playing) {
            return;
        }
        const t = this.audio.currentTime;
        let idx = -1;
        while (idx + 1 < this.cues.length && this.cues[idx + 1] <= t) {
            idx++;
        }
        if (idx !== this.currentIdx && idx >= 0) {
            this.currentIdx = idx;
            this.onCue(idx);
        }
        if (t >= this.endTime) {
            this.finish();
            return;
        }
        this.raf = requestAnimationFrame(() => this.loop());
    }

    // Arrêt avec fondu du son
    stop(fadeMs = 1000) {
        if (!this.playing) {
            return;
        }
        this.playing = false;
        cancelAnimationFrame(this.raf);
        if (fadeMs <= 0) {
            this.audio.pause();
            return;
        }
        const startVolume = this.audio.volume;
        const startAt = performance.now();
        const fade = () => {
            const k = Math.min(1, (performance.now() - startAt) / fadeMs);
            this.audio.volume = startVolume * (1 - k);
            if (k < 1) {
                requestAnimationFrame(fade);
            } else {
                this.audio.pause();
            }
        };
        fade();
    }

    finish() {
        if (!this.playing) {
            return;
        }
        this.stop(500);
        this.onEnd?.();
    }
}
