<template>
  <div class="min-h-screen" style="background-color: var(--theme-bg);">
    <div class="container mx-auto px-4 py-8 max-w-4xl">
      <NuxtLink :to="courseSlug ? `/subjects/${courseSlug}` : '/catalog'" class="mb-4 inline-block flex items-center gap-2 hover:underline" style="color: var(--theme-primary);">
        <span>←</span> Back
      </NuxtLink>

      <div v-if="loading" class="text-center py-12">
        <div class="text-lg" style="color: var(--theme-text-secondary);">Loading lesson...</div>
      </div>

      <div v-else-if="error" class="rounded-xl border border-red-500/30 p-4" style="background-color: rgba(239, 68, 68, 0.1); color: #dc2626;">
        {{ error }}
      </div>

      <div v-else-if="lesson" class="card">
        <h1 class="text-4xl font-bold mb-4" style="color: var(--theme-primary);">{{ lesson.title }}</h1>
        <div v-if="lesson.description" class="text-xl mb-6" style="color: var(--theme-text-secondary);">{{ lesson.description }}</div>
        <div v-if="lesson.content" class="prose max-w-none" :style="{ '--prose-headings': 'var(--theme-primary)', '--prose-links': 'var(--theme-primary)', '--prose-strong': 'var(--theme-primary)', color: 'var(--theme-text)' }">
          <div v-html="renderedContent"></div>
          <!-- Physics Simulations -->
          <template v-for="(sim, index) in physicsSimulations" :key="index">
            <PhysicsSimulation 
              :simulation-type="sim.type"
              :title="sim.title"
              :instructions="sim.instructions"
              :height="sim.height"
              :show-controls="true"
              class="my-8"
            />
          </template>
        </div>
        <div v-else style="color: var(--theme-text-secondary);">No content available</div>
      </div>
      
      <!-- Floating Voice Assistant Button -->
      <LessonVoiceButton 
        v-if="lesson && courseSlug" 
        :lesson-id="lessonId" 
        :course-slug="courseSlug"
        :lesson-url="lessonUrl"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth',
})

const route = useRoute()
const api = useApi()
const { sessionId } = useAuth()

// Decode lesson ID and courseSlug from URL (they are encoded when creating links)
const lessonId = decodeURIComponent(route.params.id as string)
const courseSlug = route.query.courseSlug ? decodeURIComponent(route.query.courseSlug as string) : ''
const lesson = ref<any>(null)
const loading = ref(true)
const error = ref('')
const lessonUrl = computed(() => typeof window !== 'undefined' ? window.location.href : '')

// Extract physics simulations from content
const physicsSimulations = ref<Array<{
  type: string
  title: string
  instructions: string
  height: number
}>>([])

// Render content with PhysicsSimulation markers removed
const renderedContent = computed(() => {
  if (!lesson.value?.content) return ''
  
  let content = lesson.value.content
  
  // Extract and remove PhysicsSimulation markers
  physicsSimulations.value = []
  const simRegex = /<PhysicsSimulation\s+([^>]+)\/>/g
  let match
  
  while ((match = simRegex.exec(content)) !== null) {
    const attrs = match[1]
    const typeMatch = attrs.match(/simulation-type="([^"]+)"/)
    const titleMatch = attrs.match(/title="([^"]+)"/)
    const instructionsMatch = attrs.match(/instructions="([^"]+)"/)
    const heightMatch = attrs.match(/:height="(\d+)"/)
    
    physicsSimulations.value.push({
      type: typeMatch ? typeMatch[1] : 'wave',
      title: titleMatch ? titleMatch[1] : 'Physics Simulation',
      instructions: instructionsMatch ? instructionsMatch[1] : 'Interactive 3D visualization',
      height: heightMatch ? parseInt(heightMatch[1], 10) : 500
    })
  }
  
  // Remove markers from content
  content = content.replace(simRegex, '')
  
  return content
})

onMounted(async () => {
  loading.value = true
  const response = await api.catalog.getLesson(lessonId, sessionId.value || undefined, courseSlug)
  if (response.ok && response.lesson) {
    lesson.value = response.lesson
  } else {
    error.value = response.error || 'Failed to load lesson'
  }
  loading.value = false
})

useHead({
  title: lesson.value ? `${lesson.value.title} - Masterbolt` : 'Lesson - Masterbolt',
})
</script>