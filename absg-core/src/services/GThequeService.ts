import * as path from "path";
import { fetchFolder } from "../middleware/commonHelper";
import urljoin from "url-join";

class GThequeService {
    private defaultFolderThumb = urljoin(process.env.URL_FILES, "cloud", "_", "thumb.folder.png");
    private defaultFileThumb = urljoin(process.env.URL_FILES, "cloud", "_", "thumb.file.png");

    /**
     * Retourne l'arbirescence de tout les fichiers présent dans le grenier
     */
    public getGrenaryFiles() {
        const localFiles = fetchFolder(path.join(process.env.PATH_FILES, "cloud"));

        const sortFolder = list => {
            return list
                .filter(f => f !== null)
                .sort((a, b) => {
                    // On trie par ordre les dossier avant les fichiers
                    if (a.type === "folder" && b.type !== "folder") {
                        return -1;
                    }
                    if (a.type !== "folder" && b.type === "folder") {
                        return 1;
                    }
                    if (a.type === "foler" && b.type === "folder") {
                        return a.name.localeCompare(b.name);
                    }
                    // Pour les fichiers on tri par ordre chronologique puis par titre croissant
                    return a.date !== b.date ? a.date.localeCompare(b.date) : a.name.localeCompare(b.name);
                });
        };

        // méthode récursive pour l'analye et la mise en forme de l'arborescence
        const parseFolder = (item, list, rootPath) => {
            if (item.name.startsWith("_")) {
                return null; // dossier/fichier technique a ignorer
            }

            if (item.type === "folder") {
                const localPath = urljoin(rootPath, item.name);
                let thumb = item.content.find(f => f.name === `_thumb.${item.name}`);
                if (thumb) {
                    thumb = urljoin(process.env.URL_FILES, "cloud", rootPath, `${thumb.name}${thumb.type}`);
                } else {
                    thumb = this.defaultFolderThumb;
                }
                const content = item.content.map(f => parseFolder(f, item.content, localPath)).filter(f => f !== null);
                // Si le dossier ne contient rien, on l'ignore
                if (content.length === 0) {
                    return null;
                }
                // On retourne le fichier correctement formaté
                return {
                    name: item.name,
                    type: item.type,
                    content: sortFolder(content),
                    path: "/" + localPath,
                    thumb
                };
            }

            // Pour les fichier, on récupère le thumb et on l'url publique
            let thumb = list.find(f => f.name === `_thumb.${item.name}`);
            if (thumb) {
                thumb = urljoin(process.env.URL_FILES, "cloud", rootPath, `${thumb.name}${thumb.type}`);
            } else {
                thumb = this.defaultFileThumb;
            }

            const url = urljoin(process.env.URL_FILES, "cloud", rootPath, item.name + item.type);
            const tokens = item.name.split(" - ");
            item.date = tokens[0];
            item.author = tokens[1];
            item.name = tokens.splice(2).join(" - ");
            return {
                ...item,
                thumb,
                url
            };
        };

        return sortFolder(localFiles.map(f => parseFolder(f, localFiles, "")));
    }
}

export const gthequeService = new GThequeService();
