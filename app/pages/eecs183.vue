<script setup lang="ts">
import { courseLinks } from '~/utils/course-links'
</script>

<template>
  <RedirectPage
    :label="courseLinks.eecs183.label"
    :destination="courseLinks.eecs183.destination"
  />
</template>
