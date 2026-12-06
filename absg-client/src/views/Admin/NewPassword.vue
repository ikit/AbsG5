<template>
  <v-container>
    <v-card style="width: 400px; padding:50px; margin: auto; margin: 50px auto">
      <v-form
        ref="form"
        v-model="valid"
      >
        <v-text-field
          v-model="pwd"
          label="Nouveau mot de passe"
          :rules="rules"
          required
          variant="outlined"
          validate-on="blur"
          type="password"
          autocomplete="new-password"
        />
        <v-text-field
          v-model="pwd2"
          label="Confirmer le mot de passe"
          :rules="rules"
          required
          variant="outlined"
          type="password"
          autocomplete="new-password"
        />
        <div style="text-align: center">
          <v-btn
            color="accent"
            :disabled="!valid"
            :loading="isLoading"
            @click="changePwd()"
          >
            Valider
          </v-btn>
        </div>
      </v-form>
    </v-card>
  </v-container>
</template>

<script>
import axios from 'axios';
import store from "../../store";
import { parseAxiosResponse } from '../../middleware/CommonHelper';
import { logUser } from '../../middleware/AuthHelper';
import { newPasswordError, PASSWORD_RULES } from '../../middleware/passwordReset';

export default {
    store,
    data: () => ({
        isLoading: false,
        valid: false,
        pwd: "",
        pwd2: "",
        rules: PASSWORD_RULES,
    }),
    methods: {
        changePwd() {
            const error = newPasswordError(this.pwd, this.pwd2);
            if (error) {
                store.commit('onWarning', error);
                return;
            }
            this.isLoading = true;
            axios.post("/api/users/change-pwd", { pwd: this.pwd })
            .then(response => {
                const user = parseAxiosResponse(response);
                if (user) {
                    // Le serveur a ouvert une session normale (fin de la session de secours) : on l'enregistre
                    logUser(store, user);
                    store.commit('onSnack', "Ton mot de passe a bien été modifié.");

                    // On redirige vers la page d'accueil
                    this.$router.push('/');
                }
                this.isLoading = false;
            }).catch(err => {
                store.commit('onError', err);
                this.isLoading = false;
            });
        }
    }
}
</script>


<style lang="scss" scoped>
@use '../../themes/global.scss' as *;
</style>
