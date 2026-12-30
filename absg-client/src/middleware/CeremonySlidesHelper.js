import md5 from "md5";
import { padNumber } from './CommonHelper';
import { buildMusicSlides } from './CeremonyMusicHelper';
import { buildCustomSlides } from './CeremonyCustomSlides';

const avatarUrl = userId => `/files/avatars/${padNumber(userId, 3)}.png`;
const photoUrl = photo => `/files/agpa/${photo.year}/mini/${photo.filename}`;

export const CREDITS_MUSIC_URL = "/files/agpa/credit.mp3";
export const INTRO_VIDEO_URL = "/files/agpa/intro.mp4";
export const CEREMONY_BACKGROUND_URL = "/img/agpa/ceremony-background.jpg";

/**
 * Mélange qui donne le même ordre sur tous les appareils : quand un autre admin prend la main
 * au milieu d'une catégorie, aucune photo n'est répétée ni oubliée.
 * @param items les éléments à mélanger (non modifiés)
 * @param key fonction qui renvoie un identifiant unique par élément
 */
export function stableShuffle(items, key) {
    return items
        .map(item => ({ item, rank: md5(`${key(item)}`) }))
        .sort((a, b) => (a.rank < b.rank ? -1 : 1))
        .map(e => e.item);
}

/**
 * Construit les slides de la cérémonie à partir des données de l'édition
 * @param data les données de la cérémonie (/api/agpa/ceremony/:year)
 * @param cues le découpage de la musique du palmarès "Meilleur photographe" (ou null)
 * @param extras les diapos propres à certaines éditions (cf. src/ceremonies)
 * @return { slides, credits, music, musicStart, statsSeries }
 */
export function buildCeremonySlides(data, cues, extras) {
    // Diapos propres à l'édition, puis la cérémonie officielle : titre, graphique de participation, catégories…
    let slides = [...buildCustomSlides(data.year, "intro", extras), { type: "title", year: data.year }, { type: "stats" }];
    let music = null;
    let musicStart = null;

    // Participations
    const statsSeries = [
        {
            name: 'Photos',
            type: 'column',
            yAxis: 0,
            data: data.stats.totalPhotos.map(e => +e.total)
        },
        {
            name: 'Participants',
            type: 'spline',
            yAxis: 1,
            data: data.stats.totalAuthors.map(e => +e.total)
        }
    ];

    // Categories
    const catIds = [...data.categoriesOrders, "-4", "-3", "-2", "-1"];
    for (const catId of catIds) {
        const cat = data.categories[catId];
        // Catégorie absente cette année-là (ex : pas d'AGPA d'honneur)
        if (!cat) {
            continue;
        }
        // Meilleurs photographes
        if (catId == -1 && cues && data.bestPhotographers?.length > 0) {
            // Séquence en musique, synchronisée sur le découpage du morceau
            slides.push({ type: "category", id: catId, title: cat.title });
            const built = buildMusicSlides(cues, data);
            musicStart = slides.length;
            slides = slides.concat(built.slides);
            music = { ...built, sequence: null };
        } else if (catId == -1) {
            slides.push({ type: "category", id: catId, title: cat.title });
            slides.push({
                type: "bestAuthorWaiting",
                users: stableShuffle(data.authors, a => `${data.year}-${a.userId}`).map(e => ({ ...e, avatar: avatarUrl(e.userId) }))
            });
            for (const s of [...cat.nominated].reverse()) {
                slides.push({
                    type: "bestAuthorAward",
                    ...s,
                    photos: [],
                    avatar: avatarUrl(s.userId),
                    award: `/img/agpa/cupes/cx1-${s.award}.png`
                });
            }
        } else if (catId == -4) {
            // AGPA d'honneurs
            slides.push({ type: "category", id: catId, title: cat.title });
            slides = slides.concat(cat.nominated.map(photo => ({
                type: "photoAward",
                url: photoUrl(photo),
                title: photo.title,
                username: photo.username,
                avatar: avatarUrl(photo.userId),
                award: `/img/agpa/cupes/c${`${catId}`.replace("-", "x")}-${photo.award}.png`,
            })));
        } else {
            // Les autres catégories
            slides.push({ type: "category", id: catId, title: cat.title });
            const nominated = stableShuffle(cat.nominated, photoUrl).map(photo => ({
                type: "photo",
                url: photoUrl(photo),
                title: photo.title,
                username: photo.username,
                avatar: avatarUrl(photo.userId),
            }));
            slides = slides.concat(nominated);
            slides.push({ type: "awardWaiting", photos: nominated.map(e => e.url) });
            const awards = cat.nominated.map(photo => ({
                type: "photoAward",
                url: photoUrl(photo),
                title: photo.title,
                username: photo.username,
                avatar: avatarUrl(photo.userId),
                award: `/img/agpa/cupes/c${`${catId}`.replace("-", "x")}-${photo.award}.png`,
            }));
            awards.pop();
            awards.reverse();
            slides = slides.concat(awards);
        }
    }

    slides = slides.concat(buildCustomSlides(data.year, "outro", extras));

    // Générique de fin : tous les participants, dans le désordre
    const credits = stableShuffle(data.authors, a => `${data.year}-${a.userId}`)
        .map(e => ({ ...e, avatar: avatarUrl(e.userId) }));

    // Pour la visio synchronisée des cérémonies, on ajoute à chaque slide une signature unique
    // pour pouvoir retrouver un slide malgré l'ordre aléatoire de certains slides
    for (const s of slides) {
        s.hash = md5(JSON.stringify(s));
    }

    return { slides, credits, music, musicStart, statsSeries };
}

const categoryCupUrl = id => `/img/agpa/cupesMaxi/c${id}.png`;

/**
 * Liste de tous les médias (images et musiques) affichés pendant la cérémonie
 * @param built le résultat de buildCeremonySlides
 * @return liste d'url, sans doublon
 */
export function collectCeremonyAssets(built) {
    const urls = new Set([CEREMONY_BACKGROUND_URL, CREDITS_MUSIC_URL]);
    const add = url => typeof url === "string" && url && urls.add(url);
    for (const s of built.slides) {
        if (s.type === "category") {
            add(categoryCupUrl(s.id));
        }
        add(s.url);
        add(s.avatar);
        add(s.award);
        (s.photos ?? []).forEach(add);
        (s.users ?? []).forEach(u => add(u.avatar));
        (s.tiles ?? []).forEach(t => { add(t.url); add(t.avatar); });
        (s.podium ?? []).forEach(a => { add(a.avatar); add(a.award); });
    }
    for (const c of built.credits) {
        add(c.avatar);
    }
    add(built.music?.audioUrl);
    return [...urls];
}

/**
 * Remplace les url des médias par leur version locale (cf. localizeCeremonyAssets)
 * @param built le résultat de buildCeremonySlides (modifié)
 * @param local Map url d'origine -> url locale
 */
export function applyLocalAssets(built, local) {
    const loc = url => local.get(url) ?? url;
    const fields = obj => {
        for (const key of ["url", "avatar", "award"]) {
            if (obj[key]) {
                obj[key] = loc(obj[key]);
            }
        }
    };
    for (const s of built.slides) {
        fields(s);
        if (s.type === "category") {
            s.cupUrl = loc(categoryCupUrl(s.id));
        }
        if (Array.isArray(s.photos)) {
            s.photos = s.photos.map(p => (typeof p === "string" ? loc(p) : p));
        }
        (s.users ?? []).forEach(fields);
        (s.tiles ?? []).forEach(fields);
        (s.podium ?? []).forEach(fields);
    }
    built.credits.forEach(fields);
    if (built.music) {
        built.music.audioUrl = loc(built.music.audioUrl);
    }
}
