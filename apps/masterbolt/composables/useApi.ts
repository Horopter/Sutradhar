/**
 * API Client Composable
 * Clean, typed API client for backend endpoints
 */

export interface ApiResponse<T = any> {
  ok: boolean
  error?: string
  [key: string]: any
}

export interface Course {
  slug: string
  title: string
  description: string
  image?: string
  lessons?: Lesson[]
}

export interface Lesson {
  id: string
  title: string
  description?: string
  content?: string
  courseSlug?: string
}

export interface Quiz {
  id: string
  title: string
  questions: QuizQuestion[]
}

export interface QuizQuestion {
  id: string
  question: string
  options: string[]
  correctAnswer?: number
}

export interface CodeAssignment {
  id: string
  title: string
  description: string
  prompt: string
  language: string
  starterCode?: string
  tests?: string[]
}

export interface AuthResponse {
  ok: boolean
  sessionId?: string
  userId?: string
  token?: string
  error?: string
}

export const useApi = () => {
  const config = useRuntimeConfig()
  const baseURL = config.public.optimusBaseUrl || 'http://localhost:3888'
  const get = async <T = any>(path: string, options?: { timeout?: number }): Promise<ApiResponse<T>> => {
    try {
      const response = await $fetch<ApiResponse<T>>(`${baseURL}${path}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        // Add timeout and retry for SSR
        timeout: options?.timeout || 5000,
        retry: process.server ? 0 : 1, // Don't retry on server to avoid blocking
      })
      return response
    } catch (error: any) {
      if (process.dev) {
        console.error(`API GET ${path} failed:`, error.message)
      }
      return {
        ok: false,
        error: error.message || 'Request failed',
      }
    }
  }

  const post = async <T = any>(path: string, body: any): Promise<ApiResponse<T>> => {
    try {
      const response = await $fetch<ApiResponse<T>>(`${baseURL}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body,
        // Add timeout and retry for SSR
        timeout: 5000,
        retry: process.server ? 0 : 1, // Don't retry on server to avoid blocking
      })
      return response
    } catch (error: any) {
      if (process.dev) {
        console.error(`API POST ${path} failed:`, error.message)
      }
      return {
        ok: false,
        error: error.message || 'Request failed',
      }
    }
  }

  return {
    baseURL,
    get,
    post,
    // Auth endpoints
    auth: {
      guest: () => post<AuthResponse>('/auth/guest', {}),
      magicLink: (email: string) => post<AuthResponse>('/auth/magic', { email }),
      verify: (token: string) => post<AuthResponse>('/auth/verify', { token }),
    },
    // Catalog endpoints
    catalog: {
      list: () => {
        // Catalog can be slow (file system operations), use longer timeout
        return get<{ courses: Course[] }>('/catalog', { timeout: 30000 }) // 30 seconds
      },
      getLessons: (slug: string) => get<{ lessons: Lesson[] }>(`/course/${slug}/lessons`),
      getLesson: (id: string, sessionId?: string, courseSlug?: string) => {
        const params = new URLSearchParams()
        if (sessionId) params.set('sessionId', sessionId)
        if (courseSlug) params.set('courseSlug', courseSlug)
        const query = params.toString()
        // URL encode the lesson ID to handle special characters
        const encodedId = encodeURIComponent(id)
        // Lesson content can be large, use longer timeout (30 seconds)
        return get<{ lesson: Lesson }>(`/lesson/${encodedId}${query ? '?' + query : ''}`, { timeout: 30000 })
      },
      getImages: (slug: string, keywords?: string) => {
        const query = keywords ? `?keywords=${encodeURIComponent(keywords)}` : ''
        return get<{ images: string[] }>(`/course/${slug}/images${query}`)
      },
      summarizeLesson: (lessonId: string, courseSlug: string) => {
        const encodedId = encodeURIComponent(lessonId)
        return post<{ summary: string; lessonTitle: string }>(`/lesson/${encodedId}/summarize?courseSlug=${encodeURIComponent(courseSlug)}`, {})
      },
      answerLessonQuestion: (lessonId: string, courseSlug: string, question: string, sessionId?: string) => {
        const encodedId = encodeURIComponent(lessonId)
        const params = new URLSearchParams()
        params.set('courseSlug', courseSlug)
        if (sessionId) params.set('sessionId', sessionId)
        return post<{ answer: string; citations: any[] }>(`/lesson/${encodedId}/answer?${params.toString()}`, { question })
      },
      processLessonQuery: (lessonId: string, courseSlug: string, query: string, sessionId?: string, url?: string) => {
        const encodedId = encodeURIComponent(lessonId)
        const params = new URLSearchParams()
        params.set('courseSlug', courseSlug)
        if (sessionId) params.set('sessionId', sessionId)
        return post<{ answer?: string; summary?: string; action?: string; message?: string; citations?: any[] }>(`/lesson/${encodedId}/query?${params.toString()}`, { query, url })
      },
      solveDoubt: (lessonId: string, courseSlug: string, doubt: string, sessionId?: string, userId?: string, grade?: number) => {
        const encodedId = encodeURIComponent(lessonId)
        const params = new URLSearchParams()
        params.set('courseSlug', courseSlug)
        if (sessionId) params.set('sessionId', sessionId)
        if (userId) params.set('userId', userId)
        if (grade) params.set('grade', String(grade))
        return post<{ answer: string; confidence: 'high' | 'medium' | 'low'; lessonCompleted: boolean }>(`/lesson/${encodedId}/doubt?${params.toString()}`, { doubt })
      },
      getDoubtHistory: (lessonId: string, courseSlug: string, userId: string) => {
        const encodedId = encodeURIComponent(lessonId)
        const params = new URLSearchParams({ courseSlug, userId })
        return get<{ doubts: Array<{ doubt: string; answer: string; timestamp: number }> }>(`/lesson/${encodedId}/doubts?${params.toString()}`)
      },
    },
    // Quiz endpoints
    quiz: {
      get: (id: string) => get<{ quiz: Quiz }>(`/quiz/${id}`),
      submit: (id: string, userId: string, answers: any[], startedAt: number, finishedAt: number) =>
        post(`/quiz/${id}/attempt`, { userId, answers, startedAt, finishedAt }),
    },
    // Code endpoints
    code: {
      list: (courseSlug?: string) => {
        const query = courseSlug ? `?courseSlug=${encodeURIComponent(courseSlug)}` : ''
        return get<{ assignments: CodeAssignment[] }>(`/code${query}`)
      },
      get: (assignmentId: string) => get<{ assignment: CodeAssignment }>(`/code/${assignmentId}`),
      getHint: (assignmentId: string, code: string, failingTest?: string, sessionId?: string) =>
        post(`/code/${assignmentId}/hint`, { code, failingTest, sessionId }),
      run: (assignmentId: string, code: string, language: string) =>
        post(`/code/${assignmentId}/run`, { code, language }),
    },
    // Assistant endpoints
    assistant: {
      answer: (sessionId: string, question: string) =>
        post('/assistant/answer', { sessionId, question }),
      escalate: (sessionId: string, reason: string, email?: string) =>
        post('/assistant/escalate', { sessionId, reason, email }),
      forum: (sessionId: string, text: string, url?: string) =>
        post('/assistant/forum', { sessionId, text, url }),
    },
    // Progress endpoints
    progress: {
      get: (userId: string) => get(`/progress?userId=${encodeURIComponent(userId)}`),
    },
    // Schedule endpoints
    schedule: {
      createStudyPlan: (userId: string, sessionId: string) =>
        post('/schedule/study', { userId, sessionId }),
    },
    // Adaptive Learning endpoints
    learning: {
      createPath: (userId: string, courseSlug: string) =>
        post('/learning/path', { userId, courseSlug }),
      getRecommendations: (userId: string, limit?: number) =>
        get(`/learning/recommendations?userId=${userId}&limit=${limit || 5}`),
      updatePreferences: (userId: string, preferences: any) =>
        post('/learning/preferences', { userId, ...preferences }),
      adjustDifficulty: (userId: string, courseSlug: string, performance: number) =>
        post('/learning/adjust-difficulty', { userId, courseSlug, performance }),
      detectStyle: (userId: string) =>
        post('/learning/detect-style', { userId }),
    },
    // Analytics endpoints
    analytics: {
      get: (userId: string, startDate?: string, endDate?: string) => {
        const params = new URLSearchParams({ userId })
        if (startDate) params.set('startDate', startDate)
        if (endDate) params.set('endDate', endDate)
        return get(`/analytics?${params.toString()}`)
      },
      trackSession: (userId: string, activityType: string, itemsCompleted: string[], sessionStartTime?: number) =>
        post('/analytics/session', { userId, activityType, itemsCompleted, sessionStartTime }),
      predictCompletion: (userId: string, courseSlug: string) =>
        get(`/analytics/predict-completion?userId=${userId}&courseSlug=${courseSlug}`),
      detectAtRisk: (userId: string, courseSlug: string) =>
        get(`/analytics/at-risk?userId=${userId}&courseSlug=${courseSlug}`),
      getOptimalTimes: (userId: string) =>
        get(`/analytics/optimal-times?userId=${userId}`),
      getReport: (userId: string, period: 'week' | 'month' = 'week') =>
        get(`/analytics/report?userId=${userId}&period=${period}`),
    },
    // Gamification endpoints
    gamification: {
      getAchievements: (userId: string) =>
        get(`/gamification/achievements?userId=${userId}`),
      awardBadge: (userId: string, badgeId: string) =>
        post('/gamification/award-badge', { userId, badgeId }),
      checkBadges: (userId: string, eventType: string, eventData?: any) =>
        post('/gamification/check-badges', { userId, eventType, eventData }),
      addPoints: (userId: string, amount: number, source: string) =>
        post('/gamification/points', { userId, amount, source }),
      getPoints: (userId: string) =>
        get(`/gamification/points?userId=${userId}`),
      getLeaderboard: (type: 'global' | 'course' | 'weekly' | 'monthly', courseSlug?: string, limit?: number) => {
        const params = new URLSearchParams({ type })
        if (courseSlug) params.set('courseSlug', courseSlug)
        if (limit) params.set('limit', String(limit))
        return get(`/gamification/leaderboard?${params.toString()}`)
      },
      getRank: (userId: string, type: 'global' | 'course' | 'weekly' | 'monthly', courseSlug?: string) => {
        const params = new URLSearchParams({ userId, type })
        if (courseSlug) params.set('courseSlug', courseSlug)
        return get(`/gamification/rank?${params.toString()}`)
      },
    },
    // Content Generation endpoints
    content: {
      generateSummary: (courseSlug: string, lessonId: string) =>
        post('/content/summary', { courseSlug, lessonId }),
      generateQuiz: (courseSlug: string, lessonId: string, difficulty?: string, numQuestions?: number) =>
        post('/content/quiz', { courseSlug, lessonId, difficulty, numQuestions }),
      generateExamples: (courseSlug: string, lessonId: string, topic: string, numExamples?: number) =>
        post('/content/examples', { courseSlug, lessonId, topic, numExamples }),
      generateFlashcards: (courseSlug: string, lessonId: string, numCards?: number) =>
        post('/content/flashcards', { courseSlug, lessonId, numCards }),
      generateNotes: (courseSlug: string, lessonId: string) =>
        post('/content/notes', { courseSlug, lessonId }),
      generatePracticeProblems: (courseSlug: string, lessonId: string, difficulty?: string, numProblems?: number) =>
        post('/content/practice-problems', { courseSlug, lessonId, difficulty, numProblems }),
    },
    // Social endpoints
    social: {
      createStudyGroup: (name: string, courseSlug: string, description: string, createdBy: string, isPublic?: boolean) =>
        post('/social/study-group', { name, courseSlug, description, createdBy, isPublic }),
      joinStudyGroup: (groupId: string, userId: string) =>
        post(`/social/study-group/${groupId}/join`, { userId }),
      getStudyGroups: (courseSlug: string, limit?: number) =>
        get(`/social/study-groups?courseSlug=${courseSlug}&limit=${limit || 20}`),
      createPost: (userId: string, lessonId: string, courseSlug: string, title: string, content: string, tags?: string[]) =>
        post('/social/forum/post', { userId, lessonId, courseSlug, title, content, tags }),
      getPosts: (lessonId: string, limit?: number) =>
        get(`/social/forum/posts?lessonId=${lessonId}&limit=${limit || 20}`),
      replyToPost: (postId: string, userId: string, content: string) =>
        post('/social/forum/reply', { postId, userId, content }),
      getReplies: (postId: string, limit?: number) =>
        get(`/social/forum/replies?postId=${postId}&limit=${limit || 50}`),
      upvote: (itemType: 'post' | 'reply', itemId: string, userId: string) =>
        post('/social/forum/upvote', { itemType, itemId, userId }),
      acceptAnswer: (postId: string, replyId: string, userId: string) =>
        post('/social/forum/accept-answer', { postId, replyId, userId }),
      createLiveSession: (title: string, hostId: string, courseSlug: string, type: string, scheduledAt?: number) =>
        post('/social/live-session', { title, hostId, courseSlug, type, scheduledAt }),
      getLiveSessions: (courseSlug: string) =>
        get(`/social/live-sessions?courseSlug=${courseSlug}`),
      searchPosts: (query: string, courseSlug?: string, tags?: string[], limit?: number) => {
        const params = new URLSearchParams({ query })
        if (courseSlug) params.set('courseSlug', courseSlug)
        if (tags) params.set('tags', tags.join(','))
        if (limit) params.set('limit', String(limit))
        return get(`/social/forum/search?${params.toString()}`)
      },
    },
    // Assessment endpoints
    assessment: {
      generateAdaptiveQuiz: (userId: string, courseSlug: string, lessonId: string) =>
        post('/assessment/adaptive-quiz', { userId, courseSlug, lessonId }),
      reviewCode: (submissionId: string, code: string, assignmentPrompt: string) =>
        post('/assessment/code-review', { submissionId, code, assignmentPrompt }),
      getQuizFeedback: (userId: string, quizId: string, answers: Record<string, number>) =>
        post('/assessment/quiz-feedback', { userId, quizId, answers }),
      assessSkill: (userId: string, skillName: string) =>
        post('/assessment/assess-skill', { userId, skillName }),
      generatePracticeQuestions: (userId: string, courseSlug: string, weakTopics: string[], numQuestions?: number) =>
        post('/assessment/practice-questions', { userId, courseSlug, weakTopics, numQuestions }),
      extractQuestions: (document: string, documentType: 'pdf' | 'image' | 'text', language?: string) =>
        post('/assessment/extract-questions', { document, documentType, language }),
      generateRubric: (questions: Array<{ id: string; question: string; type: string }>, rubric?: any[]) =>
        post('/assessment/generate-rubric', { questions, rubric }),
      grade: (answerSheet: string, answerSheetType: 'pdf' | 'image' | 'text', rubric: any[], language?: string) =>
        post('/assessment/grade', { answerSheet, answerSheetType, rubric, language }),
    },
    // Enhanced Code endpoints
    codeEnhanced: {
      analyze: (code: string, assignmentPrompt: string) =>
        post('/code/analyze', { code, assignmentPrompt }),
      checkSecurity: (code: string, language: string) =>
        post('/code/security', { code, language }),
      checkStyle: (code: string, language: string) =>
        post('/code/style', { code, language }),
      explain: (code: string, language: string) =>
        post('/code/explain', { code, language }),
    },
    // Counsellor endpoints
    counsellor: {
      sendMessage: (message: string, sessionId?: string, userId?: string, grade?: number) => {
        const params = new URLSearchParams()
        if (sessionId) params.set('sessionId', sessionId)
        if (userId) params.set('userId', userId)
        if (grade) params.set('grade', String(grade))
        return post<{ response: string; urgencyLevel: 'low' | 'medium' | 'high' | 'critical'; detectedAnxiety: boolean; recommendations: string[]; anonymizedMessage?: string }>(`/counsellor/message?${params.toString()}`, { message })
      },
      getHistory: (userId: string, sessionId?: string) => {
        const params = new URLSearchParams({ userId })
        if (sessionId) params.set('sessionId', sessionId)
        return get<Array<{ anonymizedMessage: string; response: string; urgencyLevel: string; timestamp: number }>>(`/counsellor/history?${params.toString()}`)
      },
    },
    // Accessibility endpoints
    accessibility: {
      getSettings: (userId: string) => get(`/accessibility/settings?userId=${encodeURIComponent(userId)}`),
      updateSettings: (userId: string, updates: any) => {
        const params = new URLSearchParams({ userId })
        return post(`/accessibility/settings?${params.toString()}`, updates)
      },
      adaptContent: (content: string, contentType: 'lesson' | 'question' | 'feedback' | 'instruction' | 'general', userId: string) =>
        post('/accessibility/adapt-content', { content, contentType, userId }),
      speechToText: (audioData: string, language?: string) =>
        post('/accessibility/speech-to-text', { audioData, language }),
      detectNeeds: (userId: string) =>
        post('/accessibility/detect-needs', { userId }),
    },
    // Voice Profile endpoints
    voice: {
      listProfiles: (userId: string) =>
        get(`/voice/profiles?userId=${encodeURIComponent(userId)}`),
      getProfile: (profileId: string) =>
        get(`/voice/profiles/${encodeURIComponent(profileId)}`),
      createProfile: (userId: string, profile: any) =>
        post('/voice/profiles', { ...profile, userId }),
      updateProfile: (profileId: string, updates: any) =>
        put(`/voice/profiles/${encodeURIComponent(profileId)}`, updates),
      deleteProfile: (profileId: string) =>
        delete(`/voice/profiles/${encodeURIComponent(profileId)}`),
      getPreferences: (userId: string) =>
        get(`/voice/preferences?userId=${encodeURIComponent(userId)}`),
      updatePreferences: (userId: string, updates: any) =>
        put(`/voice/preferences?userId=${encodeURIComponent(userId)}`, updates),
      getProfileForSubject: (userId: string, subjectOrCourseSlug: string) => {
        const params = new URLSearchParams({ userId, subject: subjectOrCourseSlug })
        return get(`/voice/profile-for-subject?${params.toString()}`)
      },
      setProfileForSubject: (userId: string, subjectOrCourseSlug: string, profileId: string) =>
        post('/voice/set-profile-for-subject', { userId, subjectOrCourseSlug, profileId }),
      getAvailableVoices: (provider: string) =>
        get(`/voice/available-voices?provider=${encodeURIComponent(provider)}`),
      // Voice Agent endpoints
      explainPage: (pageContent: string, pageUrl?: string, lessonId?: string, courseSlug?: string, sessionId?: string) => {
        const params = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''
        return post(`/voice/explain${params}`, { pageContent, pageUrl, lessonId, courseSlug })
      },
      solveDoubt: (audioData: string, audioUrl?: string, lessonId?: string, courseSlug?: string, sessionId?: string) => {
        const params = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''
        return post(`/voice/doubt${params}`, { audioData, audioUrl, lessonId, courseSlug })
      },
      handleVoiceCommand: (audioData: string, audioUrl?: string, pageContent?: string, pageUrl?: string, lessonId?: string, courseSlug?: string, sessionId?: string) => {
        const params = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''
        return post(`/voice/command${params}`, { audioData, audioUrl, pageContent, pageUrl, lessonId, courseSlug })
      },
    },
  }
}