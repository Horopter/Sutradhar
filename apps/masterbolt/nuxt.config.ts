// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  devtools: { enabled: true },
  devServer: {
    port: process.env.MASTERBOLT_PORT ? parseInt(process.env.MASTERBOLT_PORT, 10) : 3777
  },
  modules: [
    '@nuxtjs/tailwindcss',
    '@nuxt/image'
  ],
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      optimusBaseUrl: process.env.OPTIMUS_URL || 'http://localhost:3888'
    }
  },
  app: {
    head: {
      title: 'Masterbolt',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes' },
        { name: 'description', content: 'Masterbolt - Your K-12 Learning Companion. Master Math, Science, English, History, and more with AI-powered tutoring' },
        { name: 'color-scheme', content: 'light' }, // Force light mode, ignore system preference
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
      ]
    }
  }
})

