<script setup lang="ts">
const props = defineProps<{
  label: string
  destination: string
}>()

useSeoMeta({
  title: `Redirecting to ${props.label}`,
  description: `Redirect page for ${props.label}.`
})

useHead({
  meta: [
    {
      'http-equiv': 'refresh',
      content: `0;url=${props.destination}`
    }
  ],
  link: [
    {
      rel: 'canonical',
      href: props.destination
    }
  ]
})

if (import.meta.client) {
  window.location.replace(props.destination)
}
</script>

<template>
  <main class="redirect-shell">
    <section class="redirect-card">
      <p class="eyebrow">masterbolt.school</p>
      <h1>Redirecting to {{ label }}</h1>
      <p class="copy">
        If you are not redirected automatically,
        <a :href="destination">open the destination manually</a>.
      </p>
      <p class="destination">{{ destination }}</p>
    </section>
  </main>
</template>

<style scoped>
:global(body) {
  margin: 0;
  min-height: 100vh;
  background:
    radial-gradient(circle at top, rgba(242, 78, 30, 0.18), transparent 32%),
    linear-gradient(180deg, #fff8f2 0%, #f4eee4 100%);
  color: #221510;
  font-family: Georgia, 'Times New Roman', serif;
}

:global(a) {
  color: #9d3d17;
}

.redirect-shell {
  box-sizing: border-box;
  display: grid;
  min-height: 100vh;
  place-items: center;
  padding: 24px;
}

.redirect-card {
  width: min(100%, 640px);
  padding: 28px;
  border: 1px solid rgba(117, 66, 41, 0.18);
  border-radius: 24px;
  background: rgba(255, 252, 248, 0.88);
  box-shadow: 0 24px 60px rgba(84, 51, 37, 0.08);
}

.eyebrow {
  margin: 0 0 12px;
  color: #9d3d17;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 3rem);
  line-height: 1;
}

.copy {
  margin: 18px 0 0;
  color: #53392f;
  font-size: 1rem;
  line-height: 1.6;
}

.destination {
  margin: 18px 0 0;
  color: #7a6359;
  font-size: 0.92rem;
  word-break: break-word;
}
</style>
