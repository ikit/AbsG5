import { createRouter, createWebHistory } from "vue-router"
// OPTIMIZED: Lazy load all components to reduce initial bundle size
// These components are now loaded on-demand when their route is accessed
const Home = () => import("./views/Home.vue")
const E404 = () => import("./views/E404.vue")
// const Changelog = () => import("./views/Changelog.vue")
const Login = () => import("./views/User/Login.vue")
import axios from "axios"
import store from "./store"
import { checkAutentication, logoutUser } from "./middleware/AuthHelper"
import { isResetRequiredError, storeResetToken } from "./middleware/passwordReset"
import { isRateLimitError } from "./middleware/rateLimit"
import { MAIN_NAV, userHasRole } from "./middleware/navigation"

export const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
	scrollBehavior(to, from, savedPosition) {
		if (to.hash) {
			return { el: to.hash }
		} else if (savedPosition) {
    		return savedPosition
    	} else {
			return { top: 0, left: 0 }
		}
    },
    routes: [
        {
            path: "/",
            component: Home,
        },
        // Administration
        {
            path: "/admin",
            component: () => import("./views/Admin.vue"),
            children: [
                {
                    path: "",
                    redirect: () => {
                        // Rediriger vers settings pour les admins, resetpwd pour les autres
                        const user = store.state.user;
                        const isAdmin = user?.roles?.includes("admin") || false;
                        return isAdmin ? "/admin/settings" : "/admin/resetpwd";
                    }
                },
                {
                    path: "resetpwd",
                    component: () => import("./views/Admin/NewPassword.vue"),
                },
                {
                    path: "dashboard",
                    component: () => import("./views/Admin/Dashboard.vue"),
                },
                {
                    path: "settings",
                    component: () => import("./views/Admin/Settings.vue"),
                },
                {
                    path: "users",
                    component: () => import("./views/Admin/Users.vue"),
                }
            ]
        },
        // Citations
        {
            path: "/citations",
            component: () => import("./views/Citations/Browser.vue"), // import("./views/Citations.vue"),
            // children: [
            //     {
            //         path: "",
            //         redirect: "/citations/browser"
            //     },
            //     {
            //         path: "browser",
            //         component: () => import("./views/Citations/Browser.vue"),
            //     },
            //     {
            //         path: "play",
            //         component: () => import("./views/Citations/Game.vue"),
            //     },
            //     {
            //         path: "stats",
            //         component: () => import("./views/Citations/Stats.vue"),
            //     }
            // ]
        },
        // Photos
        {
            path: "/photos",
            component: () => import("./views/Photos.vue"),
            children: [
                {
                    path: "",
                    redirect: "/photos/immt"
                },
                {
                    path: "immt",
                    component: () => import("./views/Photos/Immt.vue"),
                },
                {
                    path: "albums",
                    component: () => import("./views/Photos/Albums.vue"),
                },
                {
                    path: "albums/auto",
                    component: () => import("./views/Photos/AlbumAuto.vue"),
                },
                {
                    path: "albums/:albumId",
                    component: () => import("./views/Photos/AlbumViewer.vue"),
                },
                {
                    path: "albums/:albumId/edit",
                    component: () => import("./views/Photos/AlbumEditor.vue"),
                },
                {
                    path: "browser",
                    component: () => import("./views/Photos/Browser.vue"),
                },
            ]
        },
        // Forum
        {
            path: "/forum",
            component: () => import("./views/Forum.vue"),
            children: [
                {
                    path: "",
                    redirect: "/forum/browse"
                },
                {
                    path: "tbz",
                    component: () => import("./views/Forum/Tbz.vue"),
                },
                {
                    path: "browse",
                    component: () => import("./views/Forum/Browser.vue"),
                },
                {
                    path: "browse/:forumId",
                    component: () => import("./views/Forum/Browser.vue"),
                },
                {
                    path: "read/:topicId",
                    component: () => import("./views/Forum/Read.vue"),
                }
            ]
        },
        // Trombinoscope
        {
            path: "/trombi",
            component: () => import("./views/Agenda/Trombi.vue"),
        },
        // Planning de l'appartement de Lanslevillard : l'année, ou un mois en détail
        {
            path: "/lanslevillard/:year(\\d{4})?/:month(\\d{1,2})?",
            component: () => import("./views/Lanslevillard.vue"),
            // En cours de validation : réservé aux utilisateurs autorisés dans le menu
            beforeEnter: () => userHasRole(MAIN_NAV.find(i => i.id === "lanslevillard"), checkAutentication(store)) || "/404",
        },
        // AGPA
        {
            path: "/agpa",
            component: () => import("./views/Agpa.vue"),
            children: [
                {
                    path: "",
                    redirect: "/agpa/edition"
                },
                {
                    path: "edition",
                    component: () => import("./views/Agpa/Edition.vue"),
                },
                {
                    path: "admin",
                    component: () => import("./views/Agpa/Monitoring/MonitoringMain.vue"),
                },
                {
                    path: "admin/:year",
                    component: () => import("./views/Agpa/Monitoring/MonitoringMain.vue"),
                },
                {
                    path: "rules",
                    component: () => import("./views/Agpa/Rules.vue"),
                },
                {
                    path: "archives",
                    component: () => import("./views/Agpa/ArchivesSummary.vue"),
                },
                {
                    path: "archives/:year",
                    component: () => import("./views/Agpa/ArchiveEdition.vue"),
                },
                {
                    path: "archives/:year/:catId",
                    component: () => import("./views/Agpa/ArchiveCategory.vue"),
                },
                {
                    path: "palmares",
                    component: () => import("./views/Agpa/Palmares.vue"),
                },
                {
                    // Ancienne galerie par famille, remplacée par le livre de famille (Palmarès > Mes succès)
                    path: "badges-gallery",
                    redirect: "/agpa/palmares",
                },
                {
                    path: "ceremony",
                    component: () => import("./views/Agpa/CeremonyMenu.vue"),
                },
                {
                    path: "ceremony/:year",
                    component: () => import("./views/Agpa/Ceremony.vue"),
                }
            ]
        },
        // G-theque
        {
            path: "/gtheque",
            component: () => import("./views/GTheque.vue"),
            children: [
                {
                    path: "",
                    redirect: "/gtheque/grenier"
                },
                {
                    path: "grenier",
                    component: () => import("./views/Gtheque/Grenier.vue"),
                },
                // Archives du forum AbsolumentG, consultables en lecture seule depuis le grenier
                {
                    path: "grenier/forum",
                    component: () => import("./views/Forum/Browser.vue"),
                    props: { archive: true },
                },
                {
                    path: "grenier/forum/browse/:forumId",
                    component: () => import("./views/Forum/Browser.vue"),
                    props: { archive: true },
                },
                {
                    path: "grenier/forum/read/:topicId",
                    component: () => import("./views/Forum/Read.vue"),
                    props: { archive: true },
                },
                {
                    path: "grenier/forum/tbz",
                    component: () => import("./views/Forum/Tbz.vue"),
                    props: { archive: true },
                },
                {
                    path: "grenier/:path(.*)*",
                    component: () => import("./views/Gtheque/Grenier.vue"),
                }
            ]
        },
        // Pages uniques
        {
            path: "/profile",
            component: () => import("./views/User/Profile.vue"),
        },
        {
            path: "/login",
            component: Login,
        },
        {
            path: "/forgotten",
            component: () => import("./views/User/AskNewPassword.vue"),
        },
        {
            path: "/resetpwd",
            component: () => import("./views/User/ResetPassword.vue"),
        },
        // VoyaG removed - leaflet dependency removed
        // {
        //     path: "/voyag",
        //     component: () => import("./views/VoyaG.vue"),
        // },
        // {
        //     path: "/changelog",
        //     component: Changelog
        // },

        // Error management
        {
            path: "/404",
            component: E404
        },
        {
            path: "/:pathMatch(.*)*",
            redirect: "/404"
        }
    ]
})

router.beforeEach((to) => {
    // Lien de réinitialisation reçu par email : on garde le jeton le temps de l'onglet
    // et on le retire de l'adresse (historique, partage d'écran)
    if (to.path === "/resetpwd" && to.query.session) {
        storeResetToken(String(to.query.session))
        return { path: "/resetpwd", replace: true }
    }

    // Si la page nécessite une authent ou non
    const publicPages = ["/login", "/forgotten", "/resetpwd"]
    if (publicPages.includes(to.path)) {
        return true
    }

    // Si pas d"authent, on redirige vers la page de login
    const user = checkAutentication(store)
    if (!user) {
        return "/login"
    }

    return true
  })


// On intercepte les requêtes qui échouent, pour rediriger en conséquence
axios.interceptors.response.use(
    response => {
        return response
    },
    error => {
        // Si pas de réponse (erreur réseau), on rejette simplement
        if (!error.response) {
            return Promise.reject(error)
        }

        const status = error.response.status

        // Session invalide, on force la déconnection/reconnection de l"utilisateur
        if (status === 401) {
            // Déconnecter l'utilisateur (efface le store et localStorage)
            logoutUser(store);
            // Si pas déjà sur la page de login, rediriger
            if (router.currentRoute.value.path !== "/login") {
                router.push("/login");
            }
            // Rejeter l'erreur pour que l'appelant sache que la requête a échoué
            return Promise.reject(error);
        }
        // Accès refusé, on redirige vers l"accueil
        if (status === 403) {
            return router.push("/");
        }
        // Trop de requêtes : on prévient l'utilisateur, même si la page ignore l'erreur
        if (isRateLimitError(error)) {
            store.commit("onError", error);
            return Promise.reject(error);
        }
        // Erreur du serveur
        if (status === 400 || status === 500) {
            // Cas spécial du compte sans mot de passe : la page de connexion prévient l'utilisateur
            if (isResetRequiredError(error)) {
                return Promise.reject(error);
            }

            store.commit("onError", error);
            return;
        }

        // Si il s"agit d"une route IHM inconnu on redirige vers 404
        if (error.config && !error.config.url.startsWith("/api/")) {
            router.push("/404");
        }
        // Si il s"agit d"une route interne (appel au serveur) on reste sur la même page
        return Promise.reject(error)
    });
