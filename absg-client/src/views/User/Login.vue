<template>
  <div class="gala-login">
    <!-- Fond : photo AGPA très floutée et assombrie, avec vignettage -->
    <div class="gala-login__bg" />
    <div class="gala-login__vignette" />

    <div class="gala-login__card">
      <img
        src="/img/zaffa/login.png"
        alt=""
        class="gala-login__zaffa"
      >
      <h1 class="gala-login__title">
        Absolument <span class="gala-login__g">G</span>
      </h1>
      <div class="gala-login__subtitle">
        <span class="gala-login__rule" />
        <span>Le site de la famille</span>
        <span class="gala-login__rule" />
      </div>

      <v-form
        ref="loginForm"
        class="gala-login__form"
      >
        <v-text-field
          v-model="username"
          prepend-inner-icon="fas fa-user"
          label="Identifiant"
          required
          variant="outlined"
          autocomplete="username"
          data-cy="username"
          class="gala-login__field"
          :rules="[v => !!v || 'Ce champs est obligatoire']"
          @keyup.enter="isFormValid && login()"
        />
        <v-text-field
          v-model="password"
          prepend-inner-icon="fas fa-lock"
          label="Mot de passe"
          required
          variant="outlined"
          type="password"
          autocomplete="current-password"
          data-cy="password"
          class="gala-login__field"
          :rules="[v => !!v || 'Ce champs est obligatoire']"
          @keyup.enter="isFormValid && login()"
        />
        <v-btn
          class="gala-btn gala-login__submit"
          block
          :disabled="!isFormValid"
          @click="login()"
        >
          Se connecter
        </v-btn>
        <p
          v-if="error"
          class="gala-login__error"
        >
          {{ error }}
        </p>
      </v-form>

      <router-link
        to="/forgotten"
        class="gala-login__forgot"
      >
        J'ai oublié mes identifiants
      </router-link>
    </div>
  </div>
</template>



<script>
import axios from "axios";
import store from "../../store";
import { parseAxiosResponse } from "../../middleware/CommonHelper";
import { logUser } from "../../middleware/AuthHelper";
import { isResetRequiredError } from "../../middleware/passwordReset";

export default {
    name: "Login",
    data: () => ({
        username: "",
        password: "",
        error: "",
    }),
    computed: {
        isFormValid() {
            // Simple validation: both fields must be filled
            return this.username && this.username.length > 0 && 
                   this.password && this.password.length > 0;
        }
    },
    mounted() {
        localStorage.removeItem('user');
    },
    methods: {
        login() {
            let data = {
                username: this.username,
                password: this.password
            };
            axios.post("/api/auth/login", data)
                .then(response => {
                    // L'utilisateur est bien identifié
                    let user = parseAxiosResponse(response);
                    // On log l'utilisateur
                    logUser(store, user);
                    // On redirige vers l'accueil
                    this.$router.replace({path: `/`});
                })
                .catch(error => {
                    // Cas spécial de l'erreur mot de passe à réinitialiser
                    if (isResetRequiredError(error)) {
                        store.commit('onNotif', [
                            "Réinitialisation de votre mot de passe",
                            `${this.username}, un email t'a été envoyé pour réinitialiser ton mot de passe.
                            Pense à regarder dans les spams si tu ne le trouves pas.`
                        ]);
                        return;
                    }
                    // Autres erreurs
                    store.dispatch('onError', error);
                });
        }
    }

}
</script>
