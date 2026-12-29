// Erreur 429 : trop de requêtes envoyées à l'API en peu de temps (limite par connexion internet)

/** Indique si l'API a refusé la requête parce que la limite est atteinte */
export function isRateLimitError(error) {
    return error?.response?.status === 429;
}

/**
 * Message à afficher à l'utilisateur quand la limite est atteinte
 * @param {*} error l'erreur axios ; l'API y indique le temps d'attente, en secondes
 */
export function rateLimitMessage(error) {
    const headers = error?.response?.headers;
    const seconds = Number(headers?.['retry-after'] ?? headers?.['ratelimit-reset']);
    let delay = 'dans quelques minutes';
    if (seconds > 0) {
        const minutes = Math.ceil(seconds / 60);
        delay = `dans ${minutes} minute${minutes > 1 ? 's' : ''}`;
    }
    return `Le site a reçu trop de demandes d'un coup depuis ta connexion internet, il fait une petite pause. `
        + `Ta dernière action n'a pas été prise en compte : réessaie ${delay}.`;
}
