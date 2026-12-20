<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-40 pointer-events-none"
      @click.self="close"
    >
    <!-- Semi-transparent chat pane -->
    <div
      class="absolute bottom-0 right-0 w-full sm:w-96 h-[60vh] sm:h-[70vh] pointer-events-auto flex flex-col"
      style="background: rgba(0, 0, 0, 0.75); backdrop-filter: blur(10px); border-top-left-radius: 1rem; border-top-right-radius: 1rem; box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.3);"
    >
      <!-- Header with lightning bolt icon -->
      <div
        class="flex items-center justify-between px-4 py-3 border-b"
        style="border-color: rgba(255, 255, 255, 0.1);"
      >
        <div class="flex items-center gap-2">
          <!-- Lightning Bolt Icon -->
          <svg
            class="w-6 h-6"
            style="color: #fbbf24; filter: drop-shadow(0 0 4px rgba(251, 191, 36, 0.5));"
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              d="M13 2L3 14h8l-1 8 10-12h-8l1-8z"
              stroke="currentColor"
              stroke-width="0.5"
            />
          </svg>
          <h3 class="text-lg font-semibold" style="color: var(--theme-text);">
            Voice Chat
          </h3>
          <span
            v-if="listening || speaking"
            class="ml-2 px-2 py-1 text-xs rounded-full"
            :style="listening ? 'background: rgba(239, 68, 68, 0.3); color: #fca5a5;' : 'background: rgba(34, 197, 94, 0.3); color: #86efac;'"
          >
            {{ listening ? 'Listening...' : 'Speaking...' }}
          </span>
        </div>
        <button
          @click="close"
          class="p-1 rounded hover:bg-white/10 transition-colors"
          style="color: var(--theme-text-secondary);"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Chat messages area -->
      <div
        ref="messagesContainer"
        class="flex-1 overflow-y-auto px-4 py-3 space-y-3"
        style="scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.2) transparent;"
      >
        <!-- Chronologically sorted messages (user and AI interleaved) -->
        <template v-for="(msg, index) in sortedMessages" :key="`msg-${msg.type}-${msg.timestamp}-${index}`">
          <!-- User messages -->
          <div
            v-if="msg.type === 'user'"
            class="flex justify-end"
          >
            <div
              class="max-w-[80%] px-3 py-2 rounded-lg"
              style="background: rgba(59, 130, 246, 0.3); border: 1px solid rgba(59, 130, 246, 0.5); color: #bfdbfe;"
            >
              <div class="text-xs mb-1 opacity-70">You</div>
              <div class="text-sm whitespace-pre-wrap">{{ msg.text }}</div>
              <div class="text-xs mt-1 opacity-50">{{ formatTime(msg.timestamp) }}</div>
            </div>
          </div>

          <!-- AI messages -->
          <div
            v-else-if="msg.type === 'ai'"
            class="flex justify-start"
          >
            <div
              class="max-w-[80%] px-3 py-2 rounded-lg"
              style="background: rgba(34, 197, 94, 0.3); border: 1px solid rgba(34, 197, 94, 0.5); color: #86efac;"
            >
              <div class="flex items-center gap-2 text-xs mb-1 opacity-70">
                <svg class="w-3 h-3" style="color: #fbbf24;" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z" />
                </svg>
                <span>AI Assistant</span>
              </div>
              <div class="text-sm whitespace-pre-wrap">{{ msg.text }}</div>
              <div class="text-xs mt-1 opacity-50">{{ formatTime(msg.timestamp) }}</div>
            </div>
          </div>
        </template>

        <!-- Live user transcription (while listening) - appears at the end -->
        <div
          v-if="liveUserTranscript"
          class="flex justify-end"
        >
          <div
            class="max-w-[80%] px-3 py-2 rounded-lg animate-pulse"
            style="background: rgba(59, 130, 246, 0.2); border: 1px dashed rgba(59, 130, 246, 0.5); color: #bfdbfe;"
          >
            <div class="text-xs mb-1 opacity-70">You (live)</div>
            <div class="text-sm whitespace-pre-wrap italic">{{ liveUserTranscript }}</div>
          </div>
        </div>

        <!-- Live AI transcription (while speaking) - appears at the end -->
        <div
          v-if="liveAiTranscript"
          class="flex justify-start"
        >
          <div
            class="max-w-[80%] px-3 py-2 rounded-lg animate-pulse"
            style="background: rgba(34, 197, 94, 0.2); border: 1px dashed rgba(34, 197, 94, 0.5); color: #86efac;"
          >
            <div class="flex items-center gap-2 text-xs mb-1 opacity-70">
              <svg class="w-3 h-3" style="color: #fbbf24;" fill="currentColor" viewBox="0 0 24 24">
                <path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z" />
              </svg>
              <span>AI Assistant (live)</span>
            </div>
            <div class="text-sm whitespace-pre-wrap italic">{{ liveAiTranscript }}</div>
          </div>
        </div>

        <!-- Empty state -->
        <div
          v-if="sortedMessages.length === 0 && !liveUserTranscript && !liveAiTranscript"
          class="flex items-center justify-center h-full text-center"
          style="color: var(--theme-text-secondary);"
        >
          <div>
            <svg
              class="w-12 h-12 mx-auto mb-2 opacity-50"
              style="color: #fbbf24;"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z" />
            </svg>
            <p class="text-sm">Voice chat will appear here</p>
          </div>
        </div>
      </div>
    </div>
  </div>
  </Teleport>
</template>

<script setup lang="ts">
interface ChatMessage {
  text: string
  timestamp: number
}

const props = defineProps<{
  isOpen: boolean
  listening?: boolean
  speaking?: boolean
  liveUserTranscript?: string
  liveAiTranscript?: string
  userMessages?: ChatMessage[]
  aiMessages?: ChatMessage[]
}>()

const emit = defineEmits<{
  close: []
}>()

const messagesContainer = ref<HTMLElement | null>(null)

const close = () => {
  emit('close')
}

const formatTime = (timestamp: number) => {
  const date = new Date(timestamp)
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

// Combine and sort messages chronologically
const sortedMessages = computed(() => {
  const messages: Array<{ type: 'user' | 'ai'; text: string; timestamp: number }> = []
  
  // Add user messages with type marker
  if (props.userMessages) {
    props.userMessages.forEach(msg => {
      messages.push({
        type: 'user',
        text: msg.text,
        timestamp: msg.timestamp
      })
    })
  }
  
  // Add AI messages with type marker
  if (props.aiMessages) {
    props.aiMessages.forEach(msg => {
      messages.push({
        type: 'ai',
        text: msg.text,
        timestamp: msg.timestamp
      })
    })
  }
  
  // Sort by timestamp (chronological order)
  return messages.sort((a, b) => a.timestamp - b.timestamp)
})

// Auto-scroll to bottom when new messages arrive
watch([sortedMessages, () => props.liveUserTranscript, () => props.liveAiTranscript], () => {
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
}, { deep: true })
</script>

<style scoped>
/* Custom scrollbar for webkit browsers */
:deep(::-webkit-scrollbar) {
  width: 6px;
}

:deep(::-webkit-scrollbar-track) {
  background: transparent;
}

:deep(::-webkit-scrollbar-thumb) {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
}

:deep(::-webkit-scrollbar-thumb:hover) {
  background: rgba(255, 255, 255, 0.3);
}
</style>

