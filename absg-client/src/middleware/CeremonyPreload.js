import axios from "axios";
import { parseAxiosResponse } from "./CommonHelper";
import { loadMusicCues } from "./CeremonyMusicHelper";
import { buildCeremonySlides, collectCeremonyAssets, INTRO_VIDEO_URL } from "./CeremonySlidesHelper";
import { fetchCeremonyLive } from "./CeremonyLive";
import { CONCURRENCY, preloadCeremonyAssets } from "./CeremonyAssetCache";

/**
 * Met en cache les médias des diapos, puis la vidéo d'introduction : le plus gros fichier ne retarde pas les photos
 * @param year l'édition
 * @param urls les médias des diapos
 * @param options.video vrai pour charger aussi la vidéo. Peut être une fonction, appelée une fois les photos chargées
 * @param options.onProgress callback({ done, total, failed, video }) : video est vrai quand il ne reste que la vidéo
 * @param options.onSlidesReady callback appelé quand les médias des diapos sont prêts
 * @param options.signal AbortSignal pour abandonner le chargement de la vidéo
 * @return { total, failed: [url] }
 */
export async function preloadMedia(year, urls, { video, onProgress = () => {}, onSlidesReady = () => {}, concurrency = CONCURRENCY, signal } = {}) {
    const wantsVideo = typeof video === "function" ? video : () => !!video;
    const total = urls.length + (wantsVideo() ? 1 : 0);
    const slides = await preloadCeremonyAssets(year, urls, p => onProgress({ ...p, total, video: false }), concurrency);
    await onSlidesReady();
    if (!wantsVideo()) {
        onProgress({ done: urls.length, total: urls.length, failed: slides.failed.length, video: false });
        return slides;
    }
    const intro = await preloadCeremonyAssets(year, [INTRO_VIDEO_URL], p => onProgress({
        done: urls.length + p.done, total, failed: slides.failed.length + p.failed, video: p.done === 0
    }), 1, signal);
    return { total, failed: [...slides.failed, ...intro.failed] };
}

/**
 * Met en cache tous les médias de la cérémonie d'une édition : photos, avatars, coupes, musiques, et la vidéo
 * d'introduction, qui n'est jouée qu'en direct
 * @param year l'édition
 * @param onProgress cf. preloadMedia
 * @return { total, failed: [url] }
 */
export async function preloadCeremony(year, onProgress) {
    const [response, cues, live] = await Promise.all([
        axios.get(`/api/agpa/ceremony/${year}`), loadMusicCues(), fetchCeremonyLive(year)
    ]);
    const data = parseAxiosResponse(response);
    const urls = data ? collectCeremonyAssets(buildCeremonySlides(data, cues)) : [];
    return preloadMedia(year, urls, { video: live?.live !== false, onProgress });
}
