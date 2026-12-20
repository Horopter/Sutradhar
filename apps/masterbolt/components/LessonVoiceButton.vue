<template>
  <div class="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50">
    <!-- Voice Chat Pane -->
    <VoiceChatPane
      :is-open="chatPaneOpen"
      :listening="listening"
      :speaking="speaking"
      :live-user-transcript="liveTranscript || interimTranscript"
      :live-ai-transcript="answerTranscript"
      :user-messages="chatUserMessages"
      :ai-messages="chatAiMessages"
      @close="chatPaneOpen = false"
    />
    <button
      @click="handleClick"
      :disabled="loading || speaking"
      :class="[
        'w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-lg transition-all duration-300 flex items-center justify-center touch-manipulation active:scale-95',
        listening ? 'bg-red-500 hover:bg-red-600 animate-pulse' :
        speaking ? 'bg-green-500 hover:bg-green-600 animate-pulse' : 
        loading ? 'bg-blue-500 hover:bg-blue-600 cursor-wait' :
        'hover:scale-110',
        'focus:outline-none focus:ring-4'
      ]"
      :style="!listening && !speaking && !loading ? { backgroundColor: 'var(--theme-primary)', '--tw-ring-color': 'color-mix(in srgb, var(--theme-primary) 50%, transparent)' } : {}"
      :title="listening ? `Listening... (${countdown}s)` : speaking ? 'Speaking...' : loading ? 'Processing...' : 'Ask a question (10s)'"
    >
      <!-- Lightning Bolt Icon (when chat is open) or Microphone Icon -->
      <svg 
        v-if="chatPaneOpen && !loading && !speaking && !listening" 
        class="w-8 h-8 text-white" 
        fill="currentColor" 
        viewBox="0 0 24 24"
        style="filter: drop-shadow(0 0 4px rgba(251, 191, 36, 0.5));"
      >
        <path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z" />
      </svg>
      <svg 
        v-else-if="!loading && !speaking && !listening" 
        class="w-8 h-8 text-white" 
        fill="none" 
        stroke="currentColor" 
        viewBox="0 0 24 24"
      >
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
      </svg>
      
      <!-- Listening Indicator (red pulse) -->
      <svg 
        v-if="listening" 
        class="w-8 h-8 text-white" 
        fill="currentColor" 
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="8" />
      </svg>
      
      <!-- Loading Spinner -->
      <svg 
        v-if="loading" 
        class="w-8 h-8 text-white animate-spin" 
        fill="none" 
        viewBox="0 0 24 24"
      >
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
      
      <!-- Speaking Indicator -->
      <svg 
        v-if="speaking" 
        class="w-8 h-8 text-white" 
        fill="none" 
        stroke="currentColor" 
        viewBox="0 0 24 24"
      >
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M6.343 6.343L4.93 4.93A12 12 0 000 12a12 12 0 004.93 9.757l1.414-1.414A9.969 9.969 0 012 12c0-2.485.944-4.75 2.49-6.464z" />
      </svg>
    </button>
    
    <!-- Listening Toast (appears when listening starts, disappears after 2s) -->
    <div 
      v-if="showListeningToast"
      class="absolute bottom-20 sm:bottom-24 right-0 sm:right-0 left-0 sm:left-auto px-3 sm:px-4 py-2 rounded-lg shadow-lg max-w-[calc(100vw-2rem)] sm:max-w-xs text-xs sm:text-sm mb-2 animate-fade-in"
      style="background-color: var(--theme-card); border: 1px solid color-mix(in srgb, var(--theme-primary) 50%, transparent); color: var(--theme-text);"
    >
      🎤 Listening... ({{ countdown }}s)
    </div>
    
    <!-- Processing Toast (appears when processing starts, disappears after 2s) -->
    <div 
      v-if="showProcessingToast"
      class="absolute bottom-20 sm:bottom-24 right-0 sm:right-0 left-0 sm:left-auto bg-blue-900/30 border border-blue-500/50 text-blue-200 px-3 sm:px-4 py-2 rounded-lg shadow-lg shadow-blue-500/30 max-w-[calc(100vw-2rem)] sm:max-w-xs text-xs sm:text-sm mb-2 animate-fade-in"
    >
      ⚙️ Processing your question...
    </div>
    
    <!-- Error Toast -->
    <div 
      v-if="error"
      class="absolute bottom-20 right-0 bg-red-900/80 border border-red-500/50 text-red-200 px-4 py-2 rounded-lg shadow-lg max-w-xs text-sm mb-2"
    >
      {{ error }}
      <button @click="error = ''" class="ml-2 font-bold hover:text-red-100">×</button>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  lessonId: string
  courseSlug: string
  lessonUrl?: string
}>()

const { sessionId } = useAuth()
const api = useApi()
const loading = ref(false)
const speaking = ref(false)
const listening = ref(false)
const countdown = ref(10)
const error = ref('')
const statusMessage = ref('')
const liveTranscript = ref('')
const interimTranscript = ref('')
const userQuestion = ref('') // Store the user's question
const answerTranscript = ref('') // Store the answer being spoken
const showListeningToast = ref(false) // Toast for listening state
const showProcessingToast = ref(false) // Toast for processing state
const chatPaneOpen = ref(false) // Chat pane visibility
const chatUserMessages = ref<Array<{ text: string; timestamp: number }>>([])
const chatAiMessages = ref<Array<{ text: string; timestamp: number }>>([])
const synth = ref<SpeechSynthesis | null>(null)
const recognition = ref<SpeechRecognition | null>(null)
let countdownInterval: ReturnType<typeof setInterval> | null = null
let listeningToastTimeout: ReturnType<typeof setTimeout> | null = null
let processingToastTimeout: ReturnType<typeof setTimeout> | null = null

onMounted(() => {
  if (typeof window !== 'undefined') {
    if ('speechSynthesis' in window) {
      synth.value = window.speechSynthesis
    }
    
    // Initialize Web Speech Recognition API
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (SpeechRecognition) {
      try {
        recognition.value = new SpeechRecognition()
        recognition.value.continuous = true
        recognition.value.interimResults = true
        recognition.value.lang = 'en-US'
        
        recognition.value.onresult = (event: SpeechRecognitionEvent) => {
          let interim = ''
          let final = ''
          
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript
            if (event.results[i].isFinal) {
              final += transcript + ' '
            } else {
              interim += transcript
            }
          }
          
          if (final) {
            liveTranscript.value = (liveTranscript.value + final).trim()
          }
          interimTranscript.value = interim
        }
        
        recognition.value.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error)
          if (event.error === 'no-speech') {
            // No speech detected, that's okay
            return
          }
          stopListening()
          error.value = `Speech recognition error: ${event.error}`
        }
        
        recognition.value.onend = () => {
          if (listening.value && countdown.value > 0) {
            // Restart if we're still supposed to be listening
            if (recognition.value) {
              try {
                recognition.value.start()
              } catch (e) {
                // Already started, ignore
              }
            }
          }
        }
        
        console.log('Speech recognition initialized successfully')
      } catch (e) {
        console.error('Failed to initialize speech recognition:', e)
        error.value = 'Failed to initialize speech recognition. Please refresh the page and try again.'
      }
    } else {
      console.warn('Web Speech Recognition API not available in this browser')
      // Don't show error immediately, only when user tries to use it
    }
  }
})

const stopListening = () => {
  listening.value = false
  showListeningToast.value = false // Hide listening toast
  if (listeningToastTimeout) {
    clearTimeout(listeningToastTimeout)
    listeningToastTimeout = null
  }
  if (countdownInterval) {
    clearInterval(countdownInterval)
    countdownInterval = null
  }
  if (recognition.value) {
    recognition.value.stop()
  }
  // Get final transcript and store as user question
  const finalText = (liveTranscript.value + ' ' + interimTranscript.value).trim()
  if (finalText) {
    userQuestion.value = finalText
  }
  liveTranscript.value = ''
  interimTranscript.value = ''
  return finalText
}

const startListening = async () => {
  if (!recognition.value) {
    error.value = 'Speech recognition not supported in this browser. Please use Chrome, Edge, or Safari.'
    return
  }
  
  // Check microphone permissions first
  try {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Stop the stream immediately, we just needed permission
      stream.getTracks().forEach(track => track.stop())
    }
  } catch (permError: any) {
    console.error('Microphone permission error:', permError)
    if (permError.name === 'NotAllowedError' || permError.name === 'PermissionDeniedError') {
      error.value = 'Microphone permission denied. Please allow microphone access in your browser settings.'
    } else if (permError.name === 'NotFoundError') {
      error.value = 'No microphone found. Please connect a microphone and try again.'
    } else {
      error.value = `Microphone error: ${permError.message || 'Unknown error'}`
    }
    return
  }
  
  listening.value = true
  liveTranscript.value = ''
  interimTranscript.value = ''
  userQuestion.value = '' // Clear previous question
  answerTranscript.value = '' // Clear previous answer
  countdown.value = 10
  statusMessage.value = ''
  
  // Open chat pane when listening starts
  if (!chatPaneOpen.value) {
    chatPaneOpen.value = true
  }
  
  // Show listening toast for 2 seconds
  showListeningToast.value = true
  if (listeningToastTimeout) {
    clearTimeout(listeningToastTimeout)
  }
  listeningToastTimeout = setTimeout(() => {
    showListeningToast.value = false
  }, 2000)
  
  // Start countdown
  countdownInterval = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0) {
      const finalText = stopListening()
      // Show processing toast for 2 seconds
      showProcessingToast.value = true
      if (processingToastTimeout) {
        clearTimeout(processingToastTimeout)
      }
      processingToastTimeout = setTimeout(() => {
        showProcessingToast.value = false
      }, 2000)
      
      if (finalText) {
        handleTranscript(finalText)
      } else {
        error.value = 'No speech detected. Please try again.'
        showProcessingToast.value = false
      }
    }
  }, 1000)
  
  try {
    recognition.value.start()
  } catch (e: any) {
    console.error('Failed to start recognition:', e)
    stopListening()
    if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
      error.value = 'Microphone permission denied. Please allow microphone access and try again.'
    } else if (e.name === 'NotFoundError') {
      error.value = 'No microphone found. Please connect a microphone and try again.'
    } else if (e.message && e.message.includes('already started')) {
      // Recognition already started, that's okay
      return
    } else {
      error.value = `Failed to start listening: ${e.message || 'Unknown error'}`
    }
  }
}

const handleTranscript = async (transcript: string) => {
  if (!transcript || transcript.trim().length === 0) {
    error.value = 'No speech detected. Please try again.'
    statusMessage.value = ''
    return
  }
  
  loading.value = true
  
  try {
    // Get current page URL if not provided
    const currentUrl = props.lessonUrl || (typeof window !== 'undefined' ? window.location.href : '')
    
    // Process query - can be regular question or action request
    const response = await api.catalog.processLessonQuery(
      props.lessonId,
      props.courseSlug,
      transcript,
      sessionId.value || undefined,
      currentUrl
    )
    
    if (!response.ok) {
      throw new Error(response.error || 'Failed to process query')
    }
    
    loading.value = false
    
    // Determine the answer text to speak and display
    let answerText = ''
    if (response.action) {
      // Action was executed
      answerText = response.message || `${response.action} completed successfully`
    } else if (response.answer) {
      // Regular answer
      answerText = response.answer
    } else if (response.summary) {
      // Summary response
      answerText = response.summary
    }
    
    // Add user message to chat
    if (transcript.trim()) {
      chatUserMessages.value.push({
        text: transcript.trim(),
        timestamp: Date.now(),
      })
    }
    
    // Display answer in bubble and speak it
    if (answerText && synth.value) {
      answerTranscript.value = answerText
      speaking.value = true
      synth.value.cancel()
      
      // Open chat pane when AI starts speaking
      if (!chatPaneOpen.value) {
        chatPaneOpen.value = true
      }
      
      // Get voice profile for current subject/course
      let voiceProfile: any = null
      try {
        const route = useRoute()
        const courseSlug = (route.params.courseSlug as string) || props.courseSlug || 'general'
        // Get userId from session or props
        const userId = sessionId.value || (props as any).userId || 'anonymous'
        
        if (userId && userId !== 'anonymous') {
          const profileResult = await api.voice.getProfileForSubject(userId, courseSlug)
          if (profileResult.ok && profileResult.data) {
            voiceProfile = profileResult.data
          }
        }
      } catch (error) {
        console.warn('Failed to get voice profile, using default', error)
      }
      
      const utterance = new SpeechSynthesisUtterance(answerText)
      
      // Apply voice profile settings if available
      if (voiceProfile) {
        utterance.rate = voiceProfile.rate || 1.0
        utterance.pitch = voiceProfile.pitch || 1.0
        utterance.volume = voiceProfile.volume || 1.0
        utterance.lang = voiceProfile.language || 'en-US'
        
        // Try to set voice by name if browser supports it
        if (voiceProfile.name && synth.value.getVoices) {
          const voices = synth.value.getVoices()
          const selectedVoice = voices.find((v: SpeechSynthesisVoice) => 
            v.name.toLowerCase().includes(voiceProfile.name.toLowerCase()) ||
            v.lang.startsWith(voiceProfile.language || 'en')
          )
          if (selectedVoice) {
            utterance.voice = selectedVoice
          }
        }
      } else {
        // Default settings
        utterance.rate = 1.0
        utterance.pitch = 1.0
        utterance.volume = 1.0
      }
      
      utterance.onend = () => {
        speaking.value = false
        // Add AI message to chat when speaking ends
        if (answerText && answerText.trim()) {
          chatAiMessages.value.push({
            text: answerText.trim(),
            timestamp: Date.now(),
          })
        }
        // Clear live transcripts after answer is spoken
        setTimeout(() => {
          userQuestion.value = ''
          answerTranscript.value = ''
          statusMessage.value = ''
          showProcessingToast.value = false
        }, 500) // Small delay for smooth transition
      }
      
      utterance.onerror = (e) => {
        console.error('Speech synthesis error:', e)
        speaking.value = false
        error.value = 'Failed to play audio. Answer: ' + answerText
        // Add AI message even on error
        if (answerText && answerText.trim()) {
          chatAiMessages.value.push({
            text: answerText.trim(),
            timestamp: Date.now(),
          })
        }
        // Clear bubbles on error too
        setTimeout(() => {
          userQuestion.value = ''
          answerTranscript.value = ''
          showProcessingToast.value = false
        }, 2000)
      }
      
      synth.value.speak(utterance)
    } else if (answerText) {
      // No audio available, add to chat and show in answer bubble
      if (answerText.trim()) {
        chatAiMessages.value.push({
          text: answerText.trim(),
          timestamp: Date.now(),
        })
      }
      answerTranscript.value = answerText
      showProcessingToast.value = false
      setTimeout(() => {
        userQuestion.value = ''
        answerTranscript.value = ''
        statusMessage.value = ''
      }, 5000)
    }
  } catch (err: any) {
    loading.value = false
    error.value = err.message || 'Failed to process question'
    statusMessage.value = ''
    showProcessingToast.value = false
  }
}

const handleClick = () => {
  // If already processing or speaking, stop it
  if (loading.value || speaking.value) {
    // Stop if already processing
    if (synth.value) {
      synth.value.cancel()
      speaking.value = false
    }
    // Clear bubbles when stopped
    setTimeout(() => {
      userQuestion.value = ''
      answerTranscript.value = ''
      statusMessage.value = ''
      showProcessingToast.value = false
    }, 500)
    return
  }
  
  // If currently listening, stop and process
  if (listening.value) {
    // Stop listening early if clicked again
    const finalText = stopListening()
    if (finalText) {
      // Show processing toast for 2 seconds
      showProcessingToast.value = true
      if (processingToastTimeout) {
        clearTimeout(processingToastTimeout)
      }
      processingToastTimeout = setTimeout(() => {
        showProcessingToast.value = false
      }, 2000)
      handleTranscript(finalText)
    }
  } else {
    // Start listening immediately (chat pane will open automatically in startListening)
    error.value = ''
    statusMessage.value = ''
    answerTranscript.value = '' // Clear previous answer
    showProcessingToast.value = false // Clear any existing processing toast
    if (processingToastTimeout) {
      clearTimeout(processingToastTimeout)
      processingToastTimeout = null
    }
    startListening()
  }
}

// Cleanup on unmount
onUnmounted(() => {
  stopListening()
  if (synth.value) {
    synth.value.cancel()
  }
  if (countdownInterval) {
    clearInterval(countdownInterval)
    countdownInterval = null
  }
  if (listeningToastTimeout) {
    clearTimeout(listeningToastTimeout)
    listeningToastTimeout = null
  }
  if (processingToastTimeout) {
    clearTimeout(processingToastTimeout)
    processingToastTimeout = null
  }
})
</script>
