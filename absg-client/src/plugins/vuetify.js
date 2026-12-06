import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { fr } from 'vuetify/locale'
import { aliases, fa } from 'vuetify/iconsets/fa'
import { mdi } from 'vuetify/iconsets/mdi'
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import '@fortawesome/fontawesome-free/css/all.css'

export default createVuetify({
  components,
  directives,
  locale: {
    locale: 'fr',
    messages: { fr },
  },
  icons: {
    defaultSet: 'fa',
    aliases,
    sets: {
      fa,
      mdi,
    },
  },
  theme: {
    // Un seul thème : la charte sombre « gala AGPA » (noir et or).
    // Les valeurs de référence sont dans src/themes/_gala.scss.
    defaultTheme: 'gala',
    themes: {
      gala: {
        dark: true,
        colors: {
          primary: '#e2c06b',
          'on-primary': '#1a1408',
          secondary: '#a67c1f',
          'on-secondary': '#f4ecd8',
          accent: '#f6dc8e',
          'on-accent': '#1a1408',
          background: '#242529',
          'on-background': '#f4ecd8',
          surface: '#2f3136',
          'on-surface': '#f4ecd8',
          'surface-variant': '#3a3c42',
          'on-surface-variant': '#f4ecd8',
          info: '#7BB9FF',
          success: '#7fc97a',
          warning: '#f0a64a',
          error: '#ff8a8d',
          group1: '#29b6f6', // Gueudelot
          group2: '#66bb6a', // Guibert
          group3: '#ff8a65', // Guyomard
        },
      },
    },
  },
})
