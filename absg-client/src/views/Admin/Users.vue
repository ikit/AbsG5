<template>
  <div>
    <v-container>
      <v-card>
        <v-card-title>
          <v-text-field
            v-model="filter.quickFilter"
            prepend-icon="fas fa-search"
            label="Rechercher"
            single-line
            hide-details
          />
          <v-spacer />
          <v-btn @click="resetDialog(true)">
            <v-icon
              size="small"
              start
            >
              fa-plus
            </v-icon>
            Nouvel utilisateur
          </v-btn>
        </v-card-title>
        <v-data-table
          :headers="headers"
          :items="usersList"
          :search="filter.quickFilter"
          :loading="isLoading"
          loading-text="Récupération des utilisateurs..."
        >
          <template #[`item.username`]="{ item }">
            <img
              :src="item.url"
              style="width: 40px; vertical-align: middle; margin-right: 10px"
            > {{ item.username }}
          </template>

          <template #[`item.roles`]="{ item }">
            <v-chip
              v-for="r in item.roles"
              :key="r"
              :color="getRoleColor(r)"
            >
              {{ getRoleLabel(r) }}
            </v-chip>
          </template>

          <template #[`item.active`]="{ item }">
            <v-icon
              v-if="item.isActive"
              size="small"
              class="mr-2"
              color="success"
              @click="switchUserActivity(item)"
            >
              fas fa-check-circle
            </v-icon>
            <v-icon
              v-if="!item.isActive"
              size="small"
              class="mr-2"
              color="error"
              @click="switchUserActivity(item)"
            >
              fas fa-times-circle
            </v-icon>
          </template>


          <template #[`item.actions`]="{ item }">
            <v-icon
              size="small"
              class="mr-2"
              @click="editUser(item)"
            >
              fas fa-pen
            </v-icon>
          </template>
        </v-data-table>
      </v-card>
    </v-container>


    <v-dialog
      v-model="userEditor.open"
      width="800px"
    >
      <v-card>
        <v-card-title class="bg-grey-lighten-4">
          {{ userEditor.id != -1 ? `Editer le compte utilisateur n°${userEditor.id}` : "Nouvel utilisateur" }}
        </v-card-title>

        <v-form
          ref="userForm"
          @submit.prevent
        >
          <v-container
            grid-list-sm
            class="pa-4"
          >
            <v-row>
              <v-col>
                <h2>Compte utilisateur</h2>
                <p style="opacity: 0.5">
                  Informations obligatoires.
                </p>
                <v-text-field
                  v-model="userEditor.username"
                  prepend-icon="fas fa-user"
                  label="Pseudo"
                />

                <v-text-field
                  v-model="userEditor.person.email"
                  prepend-icon="fas fa-at"
                  label="Email"
                />

                <v-text-field
                  v-model="userEditor.password"
                  prepend-icon="fas fa-unlock"
                  label="Mot de passe"
                />
                <v-select
                  v-model="userEditor.roles"
                  prepend-icon="fas fa-user-tag"
                  prepend-inner=""
                  :items="roles"
                  attach
                  chips
                  label="Rôles"
                  multiple
                  item-title="label"
                  item-value="id"
                />
              </v-col>

              <v-col>
                <h2>Informations personnelles</h2>
                <p style="opacity: 0.5">
                  La date de naissance est obligatoire, le reste est recommandé.
                </p>
                <v-text-field
                  v-model="userEditor.person.lastname"
                  label="Nom"
                />

                <v-text-field
                  v-model="userEditor.person.firstname"
                  label="Prénom"
                />

                <v-select
                  v-model="userEditor.person.sex"
                  :items="sexes"
                  label="Sexe"
                  item-title="label"
                  item-value="id"
                />

                <BirthDateField v-model="userEditor.person.dateOfBirth" />

                <v-select
                  v-model="userEditor.rootFamily"
                  :items="rootFamillies"
                  label="Maison mère"
                  item-title="label"
                  item-value="id"
                />
              </v-col>
            </v-row>

            <v-row>
              <v-col cols="12">
                <h2>Relations familiales</h2>
                <p style="opacity: 0.5">
                  Informations optionnelles pour les badges AGPA.
                </p>
              </v-col>
            </v-row>

            <v-row>
              <v-col cols="4">
                <v-select
                  v-model="userEditor.person.motherId"
                  :items="mothersListForRelations"
                  label="Mère"
                  clearable
                  item-title="displayName"
                  item-value="personId"
                >
                  <template #item="{ props, item }">
                    <v-list-item v-bind="props">
                      <template #prepend>
                        <v-avatar size="32">
                          <img :src="item.raw.url">
                        </v-avatar>
                      </template>
                    </v-list-item>
                  </template>
                  <template #selection="{ item }">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <v-avatar size="24">
                        <img :src="item.raw.url">
                      </v-avatar>
                      {{ item.raw.displayName }}
                    </div>
                  </template>
                </v-select>
              </v-col>

              <v-col cols="4">
                <v-select
                  v-model="userEditor.person.fatherId"
                  :items="fathersListForRelations"
                  label="Père"
                  clearable
                  item-title="displayName"
                  item-value="personId"
                >
                  <template #item="{ props, item }">
                    <v-list-item v-bind="props">
                      <template #prepend>
                        <v-avatar size="32">
                          <img :src="item.raw.url">
                        </v-avatar>
                      </template>
                    </v-list-item>
                  </template>
                  <template #selection="{ item }">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <v-avatar size="24">
                        <img :src="item.raw.url">
                      </v-avatar>
                      {{ item.raw.displayName }}
                    </div>
                  </template>
                </v-select>
              </v-col>

              <v-col cols="4">
                <v-select
                  v-model="userEditor.person.spouseId"
                  :items="spousesListForRelations"
                  label="Conjoint(e)"
                  clearable
                  item-title="displayName"
                  item-value="personId"
                >
                  <template #item="{ props, item }">
                    <v-list-item v-bind="props">
                      <template #prepend>
                        <v-avatar size="32">
                          <img :src="item.raw.url">
                        </v-avatar>
                      </template>
                    </v-list-item>
                  </template>
                  <template #selection="{ item }">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <v-avatar size="24">
                        <img :src="item.raw.url">
                      </v-avatar>
                      {{ item.raw.displayName }}
                    </div>
                  </template>
                </v-select>
              </v-col>
            </v-row>
          </v-container>
        </v-form>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            color="primary"
            @click="resetDialog()"
          >
            Annuler
          </v-btn>
          <v-btn
            color="accent"
            @click="saveUser()"
          >
            Enregistrer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog
      v-model="userActivity.open"
      width="800px"
    >
      <v-card v-if="userActivity.user && userActivity.user.isActive">
        <v-card-title class="bg-grey-lighten-4">
          Désactiver le compte {{ userActivity.user.username }}
        </v-card-title>
        <p style="margin: 0 24px;">
          Êtes vous sûr de vouloir désactiver ce compte ?
          Il ne sera plus possible d'utiliser ce compte pour accéder au site, mais l'historique et les informations le concernant sont conservés.
        </p>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            color="primary"
            @click="userActivity.open = false"
          >
            Annuler
          </v-btn>
          <v-btn
            color="accent"
            @click="setUserIsActive(false)"
          >
            Désactiver
          </v-btn>
        </v-card-actions>
      </v-card>
      <v-card v-if="userActivity.user && !userActivity.user.isActive">
        <v-card-title class="bg-grey-lighten-4">
          Réactiver le compte {{ userActivity.user.username }}
        </v-card-title>
        <p style="margin: 0 24px;">
          Êtes vous sûr de vouloir réactiver ce compte ?
          Il ne sera à nouveau possible de l'utiliser pour accéder au site.
        </p>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            color="primary"
            @click="userActivity.open = false"
          >
            Annuler
          </v-btn>
          <v-btn
            color="accent"
            @click="setUserIsActive(true)"
          >
            Réactiver
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>



<script>
import axios from 'axios';
import store from '../../stores/helpers';
import { parseAxiosResponse, getPeopleAvatar } from '../../middleware/CommonHelper';
import BirthDateField from '../../components/BirthDateField.vue';

/** Fiche personne vide, pour un nouveau compte ou un compte sans fiche */
const emptyPerson = () => ({
    lastname: "",
    firstname: "",
    sex: "undefined",
    email: "",
    dateOfBirth: null,
    motherId: null,
    fatherId: null,
    spouseId: null,
});

export default {
    components: { BirthDateField },
    store,
    data: () => ({
        isLoading: false, // Est-ce qu'on est en train de charger la liste des utilisateurs ou non
        headers : [
          { text: 'Utilisateur', value: 'username' },
          { text: 'Nom', value: 'person.lastname' },
          { text: 'Prénom', value: 'person.firstname' },
          { text: 'Email', value: 'person.email' },
          { text: 'Dernière fois', value: 'lastActivity' },
          { text: 'Rôles', value: 'roles' },
          { text: 'Actif', value: 'active' },
          { text: '', value: 'actions' },
        ],
        filter: {
            quickfilter: null, // un filtre par recherche de mot clés multichamps: cf construction du champs quickfilter dans mounted()
            pageIndex: 0, // page courante affiché (0 = page 1)
            pageSize: 20, // nombre de usersList affichées par page
        },
        roles: [
            { id: "member", label: "Membre", comment: "Membre du site avec accès à l'ensemble des fonctionnalités de base", color:"grey"},
            { id: "admin", label: "Admin", comment: "Donne l'accès aux outils avancés d'administration", color:"red"},
            { id: "archivist", label: "Archiviste", comment: "Donne l'accès aux outils avancés pour gérer/modérer les albums photos", color:"blue"},
        ],
        sexes: [
            { id: "undefined", label: "Non défini" },
            { id: "male", label: "Homme" },
            { id: "female", label: "Femme" }
        ],
        rootFamillies: [
            { id: null, label: "Aucune" },
            { id: "gueudelot", label: "Gueudelot" },
            { id: "guibert", label: "Guibert" },
            { id: "guyomard", label: "Guyomard" },
        ],
        usersList: [], // liste des utilisateurs affichées sur la page courante

        // Les models des boites de dialogue
        userEditor: {
            open: false, // si oui ou non la boite de dialogue pour créer/éditer une citation est affichée
            id: null, // l'ID du user (vaut -1 pour la création)
            username: null, // son pseudo
            password: null, // pour initialiser ou réinitialiser son mot de passe
            roles: [], // les rôles de l'utilisateur (sans rôle c'est comme si le compte était inactif, il ne pourra accéder à rien)
            rootFamily: null, // la famille principale à laquelle ratacher l'utilisateur
            person: { // la fiche info associé à l'utilisateur
                lastname: null,
                firstname: null,
                sex: null,
                email: null,
                dateOfBirth: null,
                motherId: null,
                fatherId: null,
                spouseId: null,
            }
        },
        userActivity: {
            open: false, // si oui ou non la boite de dialogue pour confirmer la suppression d'un user est affichée
            user: null, // l'utilisateur à supprimer
        }
    }),
    computed: {
        usersListForRelations() {
            // Créer une liste des utilisateurs avec un displayName pour les selects de relations
            return this.usersList.map(u => ({
                ...u,
                personId: u.person?.id || null,
                displayName: u.person?.firstname && u.person?.lastname
                    ? `${u.person.firstname} ${u.person.lastname}`
                    : u.username,
                birthYear: u.person?.birthdate ? new Date(u.person.birthdate).getFullYear() : null
            }))
            .filter(u => u.personId !== null) // Exclure les utilisateurs sans person
            .sort((a, b) => a.displayName.localeCompare(b.displayName)); // Tri alphabétique
        },

        mothersListForRelations() {
            // Filtrer uniquement les femmes pour la sélection de la mère
            const currentUserBirthYear = this.userEditor.person?.birthdate
                ? new Date(this.userEditor.person.birthdate).getFullYear()
                : null;
            const userFamily = this.userEditor.rootFamily;

            return this.usersListForRelations.filter(u => {
                // Doit être une femme
                if (u.person?.sex !== 'female') return false;

                // IMPORTANT: Empêcher de sélectionner quelqu'un né la même année ou après l'utilisateur
                if (currentUserBirthYear && u.birthYear) {
                    if (u.birthYear >= currentUserBirthYear) return false;
                }

                // Filtrer uniquement les utilisateurs de la même famille
                if (userFamily && u.rootFamily !== userFamily) return false;

                return true;
            }).sort((a, b) => a.displayName.localeCompare(b.displayName));
        },

        fathersListForRelations() {
            // Filtrer uniquement les hommes pour la sélection du père
            const currentUserBirthYear = this.userEditor.person?.birthdate
                ? new Date(this.userEditor.person.birthdate).getFullYear()
                : null;
            const userFamily = this.userEditor.rootFamily;

            return this.usersListForRelations.filter(u => {
                // Doit être un homme
                if (u.person?.sex !== 'male') return false;

                // IMPORTANT: Empêcher de sélectionner quelqu'un né la même année ou après l'utilisateur
                if (currentUserBirthYear && u.birthYear) {
                    if (u.birthYear >= currentUserBirthYear) return false;
                }

                // Filtrer uniquement les utilisateurs de la même famille
                if (userFamily && u.rootFamily !== userFamily) return false;

                return true;
            }).sort((a, b) => a.displayName.localeCompare(b.displayName));
        },

        spousesListForRelations() {
            // Filtrer par sexe opposé si le sexe de l'utilisateur édité est défini
            const currentUserBirthYear = this.userEditor.person?.birthdate
                ? new Date(this.userEditor.person.birthdate).getFullYear()
                : null;

            let filteredList = this.usersListForRelations;

            // Filtre par sexe opposé
            if (this.userEditor.person?.sex && this.userEditor.person.sex !== 'undefined') {
                const oppositeSex = this.userEditor.person.sex === 'male' ? 'female' : 'male';
                filteredList = filteredList.filter(u => u.person?.sex === oppositeSex);
            }

            // Filtre par âge: conjoint généralement dans une fourchette de ±20 ans
            if (currentUserBirthYear) {
                filteredList = filteredList.filter(u => {
                    if (!u.birthYear) return true; // Garder si pas de date de naissance
                    const ageDiff = Math.abs(u.birthYear - currentUserBirthYear);
                    return ageDiff <= 20;
                });
            }

            return filteredList;
        }
    },
    mounted () {
        this.isLoading = true;
        this.resetDialog();
        axios.get(`/api/users/list`).then(response => {
            const result = parseAxiosResponse(response);
            // On initialise la liste des utilisateurs
            this.users = {};
            for (const u of result.users) {
                const uData = { ...u, ...getPeopleAvatar(u)};
                this.usersList.push(uData);
            }
            this.isLoading = false;
        }).catch( err => {
            store.commit("onError", err);
        });
    },
    methods: {
        resetDialog (open = false) {
            this.userEditor.open = open;
            this.userEditor.id = -1;
            this.userEditor.username = "";
            this.userEditor.password = "";
            this.userEditor.roles = ["member"];
            this.userEditor.rootFamily = null;
            this.userEditor.person = emptyPerson();
            this.$refs.userForm?.resetValidation();
        },
        editUser(user) {
            this.userEditor.open = true;
            this.userEditor.id = user.id;
            this.userEditor.username = user.username;
            this.userEditor.password = "";
            this.userEditor.roles = user.roles;
            this.userEditor.rootFamily = user.rootFamily;
            // Copie : la liste ne doit changer qu'après l'enregistrement
            this.userEditor.person = { ...emptyPerson(), ...user.person };
            this.$refs.userForm?.resetValidation();
        },
        async saveUser(user = null) {
            if (!user) {
                const { valid } = await this.$refs.userForm.validate();
                if (!valid) {
                    store.commit('onWarning', 'Certaines informations sont manquantes ou invalides');
                    return;
                }
                user = this.userEditor;
            }

            // On vérifie si tout est bien renseigné
            this.userEditor.isLoading = true;
            const that = this;

            // On envoie au serveur
            axios.post(`/api/users`, user).then(
                response => {
                    const savedUser = parseAxiosResponse(response);
                    // on reset l'IHM
                    that.resetDialog();
                    // On ajoute le nouvel utilisateur à la liste
                    that.refreshUser({ ...savedUser, ...getPeopleAvatar(savedUser) });
                },
                err => {
                    store.commit('onError', err);
                }
            );
        },
        switchUserActivity(user) {
            this.userActivity.open = true;
            this.userActivity.user = user;
        },
        setUserIsActive(isActive) {
            this.userActivity.user.isActive = isActive
            this.saveUser(this.userActivity.user);
            this.userActivity.open = false;
        },
        getRoleColor(role) {
            const r = this.roles.find(e => e.id === role);
            return r ? r.color : "none";
        },
        getRoleLabel(role) {
            const r = this.roles.find(e => e.id === role);
            return r ? r.label : "";
        },
        refreshUser(user) {
            const idx = this.usersList.findIndex(e => e.id === user.id);
            if (idx > -1) {
                this.usersList[idx] = user;
            } else {
                this.usersList.push(user);
            }
        }
    }
};
</script>

