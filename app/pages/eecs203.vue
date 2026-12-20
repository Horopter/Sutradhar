<script setup lang="ts">
import { courseLinks } from '~/utils/course-links'
</script>

<template>
  <RedirectPage
    :label="courseLinks.eecs203.label"
    :destination="courseLinks.eecs203.destination"
  />
</template>
