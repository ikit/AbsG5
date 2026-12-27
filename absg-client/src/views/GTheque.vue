<template>
  <div class="gtheque">
    <router-view />
  </div>
</template>


<style lang="scss" scoped>
// Pas de barre d'onglets ici : les bandeaux collants se calent directement sous la barre du haut
.gtheque {
    --gala-tabs-h: 0px;
}
</style>
