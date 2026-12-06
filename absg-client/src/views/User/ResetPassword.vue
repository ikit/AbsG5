<template>
  <div class="gala-login">
    <!-- Fond : photo AGPA très floutée et assombrie, avec vignettage -->
    <div class="gala-login__bg" />
    <div class="gala-login__vignette" />

    <div class="gala-login__card">
      <img
        src="/img/zaffa/password-forgotten.png"
        alt=""
        class="gala-login__zaffa gala-login__zaffa--forgotten"
      >
      <h1 class="gala-login__title">
        Absolument <span class="gala-login__g">G</span>
      </h1>
      <div class="gala-login__subtitle">
        <span class="gala-login__rule" />
        <span>Nouveau mot de passe</span>
        <span class="gala-login__rule" />
      </div>

      <!-- Lien absent, expiré ou déjà utilisé -->
      <div
        v-if="!token || expired"
        class="gala-login__sent"
      >
        <i class="fas fa-hourglass-end" />
        <h2>Lien expiré</h2>
        <p>{{ invalidMessage }}</p>
        <v-btn
          class="gala-btn gala-login__submit"
          block
          to="/forgotten"
        >
          Recevoir un nouveau lien
        </v-btn>
      </div>

      <v-form
        v-else
        ref="form"
        v-model="valid"
        class="gala-login__form"
        @submit.prevent="valid && submit()"
      >
        <p class="gala-login__text">
          Choisis ton nouveau mot de passe (au moins {{ minLength }} caractères).
        </p>
        <v-text-field
          v-model="pwd"
          prepend-inner-icon="fas fa-lock"
          label="Nouveau mot de passe"
          :rules="rules"
          required
          variant="outlined"
          type="password"
          autocomplete="new-password"
          data-cy="reset-pwd"
          class="gala-login__field"
        />
        <v-text-field
          v-model="pwd2"
          prepend-inner-icon="fas fa-lock"
          label="Confirmer le mot de passe"
          :rules="rules"
          required
          variant="outlined"
          type="password"
          autocomplete="new-password"
          data-cy="reset-pwd2"
          class="gala-login__field"
        />
        <v-btn
          class="gala-btn gala-login__submit"
          block
          type="submit"
          :disabled="!valid"
          :loading="isLoading"
          data-cy="reset-button"
        >
          Enregistrer et me connecter
        </v-btn>
        <p
          v-if="error"
          class="gala-login__error"
        >
          {{ error }}
        </p>
      </v-form>

      <router-link
        to="/login"
        class="gala-login__forgot"
      >
        Retour à la connexion
      </router-link>
    </div>
  </div>
</template>


<script>
import axios from 'axios';
import store from "../../store";
import { logoutUser, logUser } from '../../middleware/AuthHelper';
import {
    clearResetToken,
    INVALID_RESET_LINK_MESSAGE,
    MIN_PASSWORD_LENGTH,
    newPasswordError,
    PASSWORD_RULES,
    readResetToken
} from '../../middleware/passwordReset';

// Page ouverte par le lien reçu par email : choix du nouveau mot de passe, puis connexion.
// Le jeton du lien ne sert qu'ici (il n'ouvre aucune session sur le reste du site).
export default {
    name: "ResetPassword",
    data: () => ({
        token: null,
        expired: false,
        valid: false,
        isLoading: false,
        error: "",
        pwd: "",
        pwd2: "",
        rules: PASSWORD_RULES,
        minLength: MIN_PASSWORD_LENGTH,
        invalidMessage: INVALID_RESET_LINK_MESSAGE,
    }),
    mounted() {
        // Une éventuelle session ouverte dans ce navigateur sera remplacée par celle du compte réinitialisé
        logoutUser(store);
        this.token = readResetToken();
    },
    methods: {
        async submit() {
            this.error = newPasswordError(this.pwd, this.pwd2) || "";
            if (this.error) return;

            this.isLoading = true;
            try {
                // Les refus du serveur (lien expiré, mot de passe refusé) sont affichés dans la page
                const response = await axios.post(
                    "/api/auth/reset-pwd",
                    { token: this.token, pwd: this.pwd },
                    { validateStatus: () => true }
                );
                const message = response?.data?.message;
                if (response?.status === 200 && response.data?.token) {
                    clearResetToken();
                    logUser(store, response.data);
                    store.commit('onSnack', "Ton mot de passe a bien été modifié.");
                    this.$router.push('/');
                } else if (message === INVALID_RESET_LINK_MESSAGE) {
                    clearResetToken();
                    this.expired = true;
                } else {
                    this.error = message || "Impossible d'enregistrer le mot de passe. Réessaie dans un instant.";
                }
            } catch (err) {
                store.commit('onError', err);
            } finally {
                this.isLoading = false;
            }
        }
    }
}
</script>
