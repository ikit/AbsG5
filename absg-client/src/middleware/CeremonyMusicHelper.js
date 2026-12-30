import { padNumber } from './CommonHelper';

// Découpage de la musique du palmarès "Meilleur photographe" (cf. ABSG_FILES/agpa/final.json), par priorité :
// - "custom" : calage fait par un admin (supervision AGPA > Cérémonie)
// - "synced" : repères recalés automatiquement sur les temps forts (scripts/agpa-snap-cues.py)
// - le découpage d'origine
export const CUES_SOURCES = [
    { id: "custom", label: "Calage personnalisé", url: "/files/agpa/final.custom.json" },
    { id: "synced", label: "Calage automatique", url: "/files/agpa/final.synced.json" },
    { id: "raw", label: "Découpage d'origine", url: "/files/agpa/final.json" }
];

/**
 * Charge le découpage de la musique, en indiquant de quel fichier il provient
 * @return { cues, source }, ou null si aucun fichier n'est disponible
 */
export async function loadMusicCuesWithSource() {
    for (const source of CUES_SOURCES) {
        try {
            // Pas de cache : un nouveau calage doit être pris en compte immédiatement
            const response = await fetch(source.url, { cache: "no-store" });
            if (response.ok) {
                return { cues: await response.json(), source };
            }
        } catch {
            // On essaye le fichier suivant
        }
    }
    return null;
}

/**
 * Charge le découpage de la musique
 * @return le découpage, ou null si aucun fichier n'est disponible
 */
export async function loadMusicCues() {
    return (await loadMusicCuesWithSource())?.cues ?? null;
}

export function timecode(t) {
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0")}`;
}

function setInterval_(obj, start, end) {
    obj.start_seconds = Math.round(start * 1000) / 1000;
    obj.end_seconds = Math.round(end * 1000) / 1000;
    obj.start_timecode = timecode(obj.start_seconds);
    obj.end_timecode = timecode(obj.end_seconds);
    obj.duration_seconds = Math.round((obj.end_seconds - obj.start_seconds) * 1000) / 1000;
}

const sectionLabel = s => (s.rank ? RANK_LABELS[s.rank] : null) ?? s.label ?? s.id;

/**
 * Liste ordonnée des repères de transition du découpage (dans l'ordre de buildMusicSlides).
 * - slide : le repère déclenche un changement de slide dans la cérémonie
 * - locked : le repère ne peut pas être déplacé (début du morceau)
 * Le dernier repère est la fin de la séquence.
 * @param cues le découpage de la musique
 * @return liste de { key, label, time, slide, locked, photo }
 */
export function extractCuePoints(cues) {
    const points = [];
    cues.sections.forEach((s, si) => {
        if (s.subsections?.length) {
            s.subsections.forEach((sub, idx) => points.push({
                key: `sub:${si}:${idx}`,
                label: sub.label ?? sub.id,
                time: sub.start_seconds,
                slide: s.id === "remerciements",
                locked: si === 0 && idx === 0
            }));
        } else if (s.rank) {
            points.push({ key: `announce:${si}`, label: `${sectionLabel(s)} – annonce`, time: s.start_seconds, slide: true, locked: si === 0 });
            (s.photos ?? []).forEach((p, idx) => points.push({
                key: `photo:${si}:${idx}`,
                label: `${sectionLabel(s)} – photo ${idx + 1}`,
                time: p.start_seconds,
                slide: true,
                locked: false,
                photo: true
            }));
        } else {
            points.push({
                key: `section:${si}`,
                label: s.id === "conclusion" ? "Podium" : sectionLabel(s),
                time: s.start_seconds,
                slide: s.id === "conclusion",
                locked: si === 0
            });
        }
    });
    const last = cues.sections[cues.sections.length - 1];
    points.push({ key: "end", label: "Fin de la séquence", time: last.end_seconds ?? cues.audio_duration_seconds, slide: false, locked: false });
    return points;
}

/**
 * Applique de nouveaux repères au découpage, et recalcule les intervalles (fins, durées, timecodes)
 * et les transitions, comme le fait scripts/agpa-snap-cues.py
 * @param cues le découpage de la musique (non modifié)
 * @param times les nouveaux temps, dans l'ordre de extractCuePoints
 * @return le nouveau découpage, même schéma
 */
export function applyCuePoints(cues, times) {
    const out = JSON.parse(JSON.stringify(cues));
    const sections = out.sections;
    let i = 0;
    // 1. Débuts : sections, sous-sections, photos
    for (const s of sections) {
        if (s.subsections?.length) {
            s.subsections.forEach(sub => { sub.start_seconds = times[i++]; });
            s.start_seconds = s.subsections[0].start_seconds;
        } else {
            s.start_seconds = times[i++];
            (s.photos ?? []).forEach(p => { p.start_seconds = times[i++]; });
        }
    }
    const end = times[i];

    // 2. Fins : chaque intervalle se termine au début du suivant
    sections.forEach((s, si) => {
        const sEnd = si + 1 < sections.length ? sections[si + 1].start_seconds : end;
        (s.subsections ?? []).forEach((sub, idx, subs) => {
            setInterval_(sub, sub.start_seconds, idx + 1 < subs.length ? subs[idx + 1].start_seconds : sEnd);
        });
        if (s.announcement) {
            setInterval_(s.announcement, s.start_seconds, s.photos?.length ? s.photos[0].start_seconds : sEnd);
        }
        (s.photos ?? []).forEach((p, idx, photos) => {
            setInterval_(p, p.start_seconds, idx + 1 < photos.length ? photos[idx + 1].start_seconds : sEnd);
        });
        if (s.photos?.length) {
            s.photo_duration_seconds = Math.round((sEnd - s.photos[0].start_seconds) / s.photos.length * 1000) / 1000;
        }
        setInterval_(s, s.start_seconds, sEnd);
    });

    // 3. Transitions
    const all = sections.flatMap(s => [s, ...(s.subsections ?? [])]);
    for (const tr of out.transitions ?? []) {
        const target = all.find(x => x.id === tr.to);
        if (target) {
            tr.at_seconds = target.start_seconds;
            tr.timecode = target.start_timecode;
        }
    }
    out.timing_status = "Repères calés à la main (supervision AGPA > Cérémonie).";
    return out;
}

/**
 * Vérifie une liste de temps (dans l'ordre de extractCuePoints)
 * @return { errors: [idx], warnings: [idx] } : repères trop proches du précédent (< 1 s) ou photo trop courte (< 4 s)
 */
export function checkCuePoints(points, times, minGap = 1, minPhoto = 4) {
    const errors = [];
    const warnings = [];
    times.forEach((t, idx) => {
        if (idx > 0 && t - times[idx - 1] < minGap) {
            errors.push(idx);
        } else if (idx > 0 && points[idx - 1].photo && t - times[idx - 1] < minPhoto) {
            warnings.push(idx - 1);
        }
    });
    return { errors, warnings };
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
 * Les tuiles débordent de leur cellule pour se chevaucher ; les lignes impaires sont décalées,
 * et chaque tuile est déplacée et redimensionnée aléatoirement pour un effet "jeté en vrac".
 * L'empilement est laissé à l'appelant (cf. buildMusicSlides : ordre d'apparition).
 * @param count nombre de tuiles
 * @return liste de { x, y, w, h } (en px, coin supérieur gauche), dans un ordre aléatoire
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
            const cx = padding + shift + (col + 0.5) * cellW + (Math.random() - 0.5) * cellW * 0.6;
            const cy = padding + (row + 0.5) * cellH + (Math.random() - 0.5) * cellH * 0.6;
            // Taille variable, format conservé
            const k = 0.85 + Math.random() * 0.3;
            const tw = Math.min(w * k, width);
            const th = Math.min(h * k, height);
            cells.push({
                x: Math.min(Math.max(cx - tw / 2, 0), width - tw),
                y: Math.min(Math.max(cy - th / 2, 0), height - th),
                w: tw,
                h: th
            });
        }
    }
    // Mélange de Fisher-Yates : les tuiles apparaissent un peu partout sur le slide
    for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    return cells;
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
            // Les délais croissent avec idx : chaque nouvelle tuile arrive au-dessus des précédentes
            z: idx + 1,
            userId: p.userId,
            username: p.username,
            avatar: avatarUrl(p.userId),
            url: photoUrl(year, p.photo),
            rotation: Math.round(Math.random() * 14 - 7),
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
 * Récupère le son des musiques jouées par l'animateur, pour le diffuser dans la visio
 * (l'animateur continue de les entendre). À créer lors d'un clic, sinon le navigateur bloque le son.
 */
export class MusicMixer {
    constructor(audios) {
        this.context = new AudioContext();
        this.output = this.context.createMediaStreamDestination();
        for (const audio of audios) {
            const source = this.context.createMediaElementSource(audio);
            source.connect(this.context.destination);
            source.connect(this.output);
        }
        this.context.resume();
    }

    get track() {
        return this.output.stream.getAudioTracks()[0];
    }

    close() {
        this.context.close();
    }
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
     * @param onBlocked callback appelé si le navigateur refuse de lancer la musique
     */
    constructor({ audioUrl, cues, endTime, onCue, onEnd, onBlocked }) {
        this.audio = new Audio(audioUrl);
        this.audio.preload = "auto";
        this.cues = cues;
        this.endTime = endTime;
        this.onCue = onCue;
        this.onEnd = onEnd;
        this.onBlocked = onBlocked;
        this.currentIdx = -1;
        this.playing = false;
        this.raf = null;
        this.audio.addEventListener("ended", () => this.finish());
    }

    /** Change la source du morceau (copie locale), sauf s'il est en train de jouer */
    setUrl(audioUrl) {
        if (this.audio.paused && audioUrl && this.audio.getAttribute("src") !== audioUrl) {
            this.audio.src = audioUrl;
        }
    }

    /** @param from position de départ, en secondes (reprise en cours de séquence par un autre admin) */
    start(from = 0) {
        this.audio.currentTime = from;
        this.audio.volume = 1;
        this.currentIdx = -1;
        this.playing = true;
        this.audio.play()?.catch(err => {
            console.error("Lecture de la musique impossible", err);
            // Sans action de l'utilisateur sur la page, le navigateur bloque le son
            if (this.playing && err?.name === "NotAllowedError") {
                this.playing = false;
                cancelAnimationFrame(this.raf);
                this.onBlocked?.();
            }
        });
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
            // Relancée pendant le fondu
            if (this.playing) {
                return;
            }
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
