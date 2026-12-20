// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  app: {
    head: {
      htmlAttrs: {
        lang: 'en'
      },
      titleTemplate: '%s | masterbolt.school'
    }
  },
  nitro: {
    prerender: {
      routes: ['/eecs183', '/eecs203']
    }
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true }
})
