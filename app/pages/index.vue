<script setup lang="ts">
import { courseLinkList } from '~/utils/course-links'

useSeoMeta({
  title: 'masterbolt.school',
  description: 'Quick links for Masterbolt School course resources.'
})
</script>

<template>
  <main class="page-shell">
    <section class="hero-card">
      <p class="eyebrow">masterbolt.school</p>
      <h1>Course Links</h1>
      <p class="lede">
        A minimal redirect hub for course resources, exported as a static site
        for deployment on Hostinger.
      </p>
    </section>

    <section class="links-grid" aria-label="Course redirects">
      <NuxtLink
        v-for="link in courseLinkList"
        :key="link.slug"
        :to="`/${link.slug}`"
        class="link-card"
      >
        <span class="link-card__label">{{ link.label }}</span>
        <span class="link-card__path">/{{ link.slug }}</span>
        <span class="link-card__description">{{ link.description }}</span>
        <span class="link-card__destination">{{ link.destination }}</span>
      </NuxtLink>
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
  color: inherit;
}

.page-shell {
  box-sizing: border-box;
  min-height: 100vh;
  max-width: 840px;
  margin: 0 auto;
  padding: 48px 20px 72px;
}

.hero-card {
  padding: 32px;
  border: 1px solid rgba(117, 66, 41, 0.18);
  border-radius: 28px;
  background: rgba(255, 252, 248, 0.84);
  box-shadow: 0 24px 60px rgba(84, 51, 37, 0.08);
  backdrop-filter: blur(10px);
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
  font-size: clamp(2.4rem, 6vw, 4.2rem);
  line-height: 0.95;
}

.lede {
  max-width: 54ch;
  margin: 18px 0 0;
  color: #5c4439;
  font-size: 1.05rem;
  line-height: 1.7;
}

.links-grid {
  display: grid;
  gap: 16px;
  margin-top: 28px;
}

.link-card {
  display: grid;
  gap: 8px;
  padding: 24px;
  border: 1px solid rgba(117, 66, 41, 0.15);
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 18px 40px rgba(84, 51, 37, 0.06);
  text-decoration: none;
  transition:
    transform 160ms ease,
    box-shadow 160ms ease,
    border-color 160ms ease;
}

.link-card:hover,
.link-card:focus-visible {
  transform: translateY(-3px);
  border-color: rgba(157, 61, 23, 0.35);
  box-shadow: 0 24px 46px rgba(84, 51, 37, 0.12);
}

.link-card__label {
  font-size: 1.4rem;
  font-weight: 700;
}

.link-card__path {
  color: #9d3d17;
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.link-card__description {
  color: #53392f;
  line-height: 1.55;
}

.link-card__destination {
  color: #7a6359;
  font-size: 0.92rem;
  word-break: break-word;
}

@media (max-width: 640px) {
  .page-shell {
    padding: 28px 16px 48px;
  }

  .hero-card,
  .link-card {
    padding: 20px;
    border-radius: 20px;
  }
}
</style>
