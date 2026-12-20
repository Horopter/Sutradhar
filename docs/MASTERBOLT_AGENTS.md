# Masterbolt Agent Usage

## Overview

Masterbolt (frontend) accesses the following Optimus agents via API endpoints:

## Agents Used by Masterbolt

### 1. **AuthAgent** ✅
**Endpoints:**
- `POST /auth/guest` - Create guest session
- `POST /auth/magic` - Send magic link email
- `POST /auth/verify` - Verify magic link token

**Purpose:** User authentication and session management

---

### 2. **TutoringAgent** ✅
**Endpoints:**
- `POST /lesson/:id/query` - Ask question about lesson (with intent detection)
- `POST /lesson/:id/answer` - Direct answer to question
- `POST /lesson/:id/summarize` - Summarize lesson
- `POST /assistant/answer` - General assistant question
- `POST /assistant/escalate` - Escalate to human support

**Purpose:** 
- AI tutoring and Q&A
- Lesson summarization
- Student assistance
- Escalation handling

**Features:**
- Patience and kindness
- Age-appropriateness checks
- Internet search (when appropriate)
- Socratic method
- Subject relevance validation

---

### 3. **QuizAgent** ✅
**Endpoints:**
- `GET /quiz/:id` - Get quiz
- `POST /quiz/:id/attempt` - Submit quiz attempt

**Purpose:** Quiz management and submission

---

### 4. **AssessmentAgent** ✅
**Endpoints:**
- `POST /assessment/adaptive-quiz` - Generate adaptive quiz
- `POST /assessment/code-review` - Review code submission
- `POST /assessment/quiz-feedback` - Get quiz feedback
- `POST /assessment/assess-skill` - Assess student skill
- `POST /assessment/practice-questions` - Generate practice questions

**Purpose:**
- Adaptive quiz generation
- Code review and grading
- Skill assessment
- Practice question generation
- Quiz feedback

---

### 5. **CodeAgent** ✅
**Endpoints:**
- `GET /code` - List code assignments
- `GET /code/:assignmentId` - Get coding assignment
- `POST /code/:assignmentId/hint` - Get hint for assignment
- `POST /code/:assignmentId/run` - Run code with sandboxing
- `POST /code/analyze` - Analyze code in real-time
- `POST /code/security` - Check code security
- `POST /code/style` - Check code style
- `POST /code/explain` - Explain code

**Purpose:**
- Coding assignment management
- Code execution and sandboxing
- Code analysis and feedback
- Hints (never full solutions)
- Security and style checking

---

### 6. **CourseAgent** ✅
**Endpoints:**
- `GET /catalog` - List courses
- `GET /course/:slug/lessons` - List lessons for course
- `GET /lesson/:id` - Get lesson content
- `GET /course/:slug/images` - Get course images

**Purpose:** Course and lesson content management

---

### 7. **ContentGenerationAgent** ✅
**Endpoints:**
- `POST /content/summary` - Generate lesson summary
- `POST /content/quiz` - Generate quiz
- `POST /content/examples` - Generate examples
- `POST /content/flashcards` - Generate flashcards
- `POST /content/notes` - Generate study notes
- `POST /content/practice-problems` - Generate practice problems

**Purpose:** AI-powered content generation for lessons

---

### 8. **ProgressAgent** ✅
**Endpoints:**
- `GET /progress` - Get user progress

**Purpose:** Track and report user learning progress

---

### 9. **StudyPlanAgent** ✅
**Endpoints:**
- `POST /schedule/study` - Create study plan

**Purpose:** Spaced repetition and study scheduling

---

### 10. **AdaptiveLearningAgent** ✅
**Endpoints:**
- `POST /learning/path` - Create personalized learning path
- `GET /learning/recommendations` - Get content recommendations
- `PUT /learning/preferences` - Update learning preferences
- `POST /learning/adjust-difficulty` - Adjust difficulty based on performance
- `POST /learning/detect-style` - Detect learning style

**Purpose:**
- Personalized learning paths
- Content recommendations
- Difficulty adjustment
- Learning style detection

---

### 11. **AnalyticsAgent** ✅
**Endpoints:**
- `GET /analytics` - Get learning analytics
- `POST /analytics/session` - Track session
- `GET /analytics/predict-completion` - Predict course completion
- `GET /analytics/at-risk` - Detect at-risk students
- `GET /analytics/optimal-times` - Get optimal study times
- `GET /analytics/report` - Get analytics report

**Purpose:**
- Learning analytics and insights
- Predictive analytics
- At-risk student detection
- Performance tracking

---

### 12. **GamificationAgent** ✅
**Endpoints:**
- `GET /gamification/achievements` - Get achievements
- `POST /gamification/award-badge` - Award badge
- `POST /gamification/check-badges` - Check for badge eligibility
- `POST /gamification/points` - Add points
- `GET /gamification/points` - Get points
- `GET /gamification/leaderboard` - Get leaderboard
- `GET /gamification/rank` - Get user rank

**Purpose:**
- Achievements and badges
- Points system
- Leaderboards
- Motivation and engagement

---

### 13. **SocialAgent** ✅
**Endpoints:**
- `POST /social/study-group` - Create study group
- `POST /social/study-group/:groupId/join` - Join study group
- `GET /social/study-groups` - Get study groups
- `POST /social/forum/post` - Create forum post
- `GET /social/forum/posts` - Get forum posts
- `POST /social/forum/reply` - Reply to post
- `GET /social/forum/replies` - Get replies
- `POST /social/forum/upvote` - Upvote post/reply
- `POST /social/forum/accept-answer` - Accept answer
- `POST /social/live-session` - Create live session
- `GET /social/live-sessions` - Get live sessions
- `GET /social/forum/search` - Search forum posts

**Purpose:**
- Study groups
- Forum discussions
- Peer interactions
- Live study sessions

---

### 14. **ImageAgent** ✅
**Endpoints:**
- `GET /course/:slug/images` - Get course images

**Purpose:** Fetch and cache course images

---

### 15. **NotificationAgent** ✅
**Endpoints:**
- `POST /assistant/forum` - Post to forum (via assistant)

**Purpose:** Notifications and forum posting

---

## Summary

**Total Agents Used: 15**

| Agent | Primary Use Case | Endpoints |
|-------|-----------------|-----------|
| **TutoringAgent** | AI Tutoring, Q&A | 5 |
| **AssessmentAgent** | Grading, Quizzes, Skill Assessment | 5 |
| **CodeAgent** | Coding Assignments, Code Review | 8 |
| **QuizAgent** | Quiz Management | 2 |
| **ContentGenerationAgent** | AI Content Generation | 6 |
| **SocialAgent** | Study Groups, Forums | 12 |
| **AnalyticsAgent** | Learning Analytics | 6 |
| **GamificationAgent** | Achievements, Points, Leaderboards | 7 |
| **AdaptiveLearningAgent** | Personalized Learning | 5 |
| **CourseAgent** | Course/Lesson Content | 4 |
| **ProgressAgent** | Progress Tracking | 1 |
| **StudyPlanAgent** | Study Scheduling | 1 |
| **ImageAgent** | Image Management | 1 |
| **AuthAgent** | Authentication | 3 |
| **NotificationAgent** | Notifications | 1 |

## All Requests Protected by Sentinel

**All** agent requests from Masterbolt are automatically protected by:
- ✅ Age-appropriateness checks
- ✅ Safety guardrails
- ✅ Rate limiting
- ✅ Abuse detection
- ✅ Subject relevance validation
- ✅ Content appropriateness

The Sentinel Agent monitors every request at both:
1. **Route level** (middleware)
2. **Agent level** (BaseAgent)

---

*Last Updated: Current Session*

