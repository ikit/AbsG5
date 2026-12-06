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
      <p class="gala-login__bubble">
        Alors comme ça on a oublié ses papiers&nbsp;?
      </p>
      <h1 class="gala-login__title">
        Absolument <span class="gala-login__g">G</span>
      </h1>
      <div class="gala-login__subtitle">
        <span class="gala-login__rule" />
        <span>Mot de passe oublié</span>
        <span class="gala-login__rule" />
      </div>

      <v-form
        v-if="!sent"
        ref="form"
        v-model="valid"
        class="gala-login__form"
        @submit.prevent="valid && go()"
      >
        <p class="gala-login__text">
          Indique l'adresse email de ton compte : tu recevras un lien pour choisir un nouveau mot de passe.
        </p>
        <v-text-field
          v-model="email"
          prepend-inner-icon="fas fa-envelope"
          label="Adresse email"
          :rules="rules"
          required
          variant="outlined"
          type="email"
          autocomplete="email"
          data-cy="forgotten-email"
          class="gala-login__field"
        />
        <v-btn
          class="gala-btn gala-login__submit"
          block
          type="submit"
          :disabled="!valid"
          data-cy="forgotten-button"
        >
          Réinitialiser mon mot de passe
        </v-btn>
      </v-form>
      <div
        v-else
        class="gala-login__sent"
      >
        <i class="fas fa-envelope-open-text" />
        <h2>Merci.</h2>
        <p>Si un compte utilise l'adresse <strong>{{ sentTo }}</strong>, un email vient de lui être envoyé avec un lien pour choisir un nouveau mot de passe. Ce lien est valable 10 minutes.</p>
        <p>Pense à regarder dans <strong>tes spams</strong> si tu ne le vois pas.</p>
      </div>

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
import { EMAIL_RULES } from '../../middleware/passwordReset';

export default {
    store,
    data: () => ({
        sent: false,
        sentTo: "",

        valid: false,
        email: "",
        rules: EMAIL_RULES,
    }),
    mounted() {
        localStorage.removeItem('user');
    },
    methods: {
        go() {
            const email = this.email.trim();
            axios.post("/api/auth/ask-new-pwd", { email })
            .then(response => {
                // Erreur serveur déjà affichée par l'intercepteur
                if (!response) return;
                // Même réponse que l'adresse soit connue ou non : on ne révèle pas qui est inscrit
                this.sentTo = email;
                this.sent = true;
            }).catch(err => {
                store.commit('onError', err);
            });
        }
    }
}
</script>
