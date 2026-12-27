/**
 * Outils de navigation dans le grenier (arborescence des fichiers du dossier "cloud")
 */
const ROOT_URL = "/gtheque/grenier";

// Présentation des dossiers racines connus, indexés par nom normalisé (voir normalizeName)
const CATEGORIES = {
    document: { icon: "fas fa-file-alt", description: "Les textes, journaux et papiers de la famille" },
    image: { icon: "fas fa-image", description: "Les photos, dessins et images d'archives" },
    video: { icon: "fas fa-film", description: "Les films et vidéos souvenirs" },
};

// Minuscules, sans accent ni "s" final
const normalizeName = name => name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/s$/, "");

/**
 * Adresse d'un dossier du grenier
 * @param segments noms des dossiers, de la racine au dossier voulu
 */
export function grenaryUrl(segments = []) {
    return [ROOT_URL, ...segments.map(encodeURIComponent)].join("/");
}

/**
 * Contenu du dossier demandé. Si un dossier est introuvable, on s'arrête au dernier niveau connu.
 * @returns {{ segments: string[], files: object[] }} le chemin réellement atteint et son contenu
 */
export function findGrenaryFolder(tree, segments = []) {
    let files = tree;
    const reached = [];
    for (const name of segments) {
        const folder = files.find(f => f.type === "folder" && f.name === name);
        if (!folder) break;
        reached.push(name);
        files = folder.content;
    }
    return { segments: reached, files };
}

/**
 * Icône et description d'un dossier racine, ou null si ce n'est pas une catégorie connue
 */
export function grenaryCategory(name) {
    return CATEGORIES[normalizeName(name)] ?? null;
}
