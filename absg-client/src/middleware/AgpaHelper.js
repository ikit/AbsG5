

export function agpaPhotoToGalleryPhoto(photo) {
    return {
        url: `/files/agpa/${photo.year}/mini/${photo.filename}`,
        thumb: `/files/agpa/${photo.year}/mini/vignette_${photo.filename}`,
        title: photo.title,
        username: photo.user ? photo.user.username : photo.username,
        rank: photo.ranking,
    };
}

/**
 * Convertit un angle d'aperçu (CSS, sens horaire, multiple de 90, éventuellement
 * négatif ou cumulé) en angle attendu par le serveur pour le champ `rotation`.
 * Le serveur utilise Jimp, dont `rotate()` tourne dans le sens anti-horaire.
 * @param {number} cssDegrees angle de l'aperçu
 * @returns {number} 0, 90, 180 ou 270
 */
export function previewRotationToServer(cssDegrees) {
    const clockwise = ((Math.round(cssDegrees / 90) * 90) % 360 + 360) % 360;
    return (360 - clockwise) % 360;
}
