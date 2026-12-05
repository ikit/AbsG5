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
          class="errorMsg"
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
                    if (error.response && error.response.data && error.response.data.message === "Réinitialisation du mot de passe requis.") {
                        store.commit('onNotif', [
                            "Réinitialisation de votre mot de passe",
                            `${this.username}, un email t'as été envoyé pour réinitialiser ton mot de passe.
                            Penses a regarder dans les spams si tu ne le trouve pas.`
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


<style lang="scss" scoped>
@use '@/themes/gala' as *;

.gala-login {
    position: relative;
    min-height: 100vh;
    min-height: 100dvh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 110px 16px 40px;
    overflow: hidden;
    background: $gala-login-bg;
}

.gala-login__bg {
    position: absolute;
    inset: 0;
    background: url('/img/agpa/ceremony-background.jpg') center / cover no-repeat;
    filter: blur(30px) brightness(.35);
    transform: scale(1.15);
}

.gala-login__vignette {
    position: absolute;
    inset: 0;
    background:
        radial-gradient(ellipse 60% 380px at 50% 0, rgba(226, 192, 107, .14), transparent 70%),
        radial-gradient(ellipse at center, transparent 35%, rgba(0, 0, 0, .75) 100%);
}

.gala-login__card {
    @include gala-double-frame(6px, .3);
    width: 400px;
    max-width: 100%;
    padding: 92px 36px 28px;
    background: rgba(14, 14, 16, .86);
    backdrop-filter: blur(6px);
    border: 1px solid $gala-border-strong;
    border-radius: $gala-radius;
    box-shadow: 0 30px 70px rgba(0, 0, 0, .7), 0 0 14px rgba(226, 192, 107, .28);
    text-align: center;
    color: $gala-ivory;
}

.gala-login__zaffa {
    position: absolute;
    top: -84px;
    left: 50%;
    transform: translateX(-50%);
    height: 160px;
    width: auto;
    filter: drop-shadow(0 8px 14px rgba(0, 0, 0, .7));
    z-index: 1;
}

.gala-login__title {
    font-family: $gala-font-script;
    font-weight: 400;
    font-size: 62px;
    line-height: 1;
    color: $gala-ivory;
    margin: 0;
    text-shadow: none;
}

.gala-login__g {
    @include gala-gold-text;
    font-weight: 700;
    display: inline-block;
    padding: .08em .18em .14em .06em;
    margin: -.08em -.18em -.14em -.06em;
}

.gala-login__subtitle {
    @include gala-smallcaps(13px, .26em);
    color: $gala-gold;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin: 6px 0 26px;
    white-space: nowrap;
}

.gala-login__rule {
    flex: 1 1 auto;
    max-width: 56px;
    height: 1px;
    background: linear-gradient(90deg, transparent, $gala-gold);

    &:last-child {
        background: linear-gradient(90deg, $gala-gold, transparent);
    }
}

.gala-login__form {
    text-align: left;
}

.gala-login__field {
    margin-bottom: 4px;

    :deep(.v-field) {
        background: $gala-field-bg-deep;
        border-radius: $gala-radius;
    }

    :deep(.v-field__input) {
        min-height: 52px;
        padding-top: 14px;
        padding-bottom: 8px;
    }

    :deep(.v-field__outline) {
        color: $gala-field-border;
    }

    :deep(.v-field--focused) {
        box-shadow: 0 0 0 1px rgba(226, 192, 107, .25), 0 0 12px rgba(226, 192, 107, .35);

        .v-field__outline {
            color: $gala-gold;
        }
    }

    :deep(.v-field__prepend-inner .v-icon) {
        color: $gala-gold;
        opacity: 1;
        font-size: 16px;
    }

    :deep(.v-label) {
        font-family: $gala-font-serif;
        font-size: 17px;
        color: $gala-silver;
    }
}

.gala-login__submit {
    margin-top: 8px;
    height: 48px !important;
}

.errorMsg {
    font-size: 1em;
    color: $gala-ko;
    margin: 12px 0 0;
    text-align: center;
}

.gala-login__forgot {
    display: inline-block;
    margin-top: 20px;
    font-family: $gala-font-serif;
    font-style: italic;
    font-size: 17px;
    color: $gala-silver;
    text-decoration: none;
    transition: color .2s ease;

    &:hover {
        color: $gala-gold;
    }
}

@include gala-mobile {
    .gala-login__card {
        width: calc(100% - 32px);
        padding: 88px 22px 24px;
    }

    .gala-login {
        padding-left: 0;
        padding-right: 0;
    }
}
</style>
