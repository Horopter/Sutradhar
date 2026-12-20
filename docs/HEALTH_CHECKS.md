# Health Checks Documentation

**Updated:** $(date)
**Status:** ✅ Comprehensive Health Checks Implemented

---

## Overview

The Optimus backend now includes comprehensive health check endpoints that monitor all critical components, agents, and services.

---

## Health Check Endpoints

### 1. Main Health Check
**Endpoint:** `GET /health`

**Description:** Comprehensive health check for all system components.

**Response:**
```json
{
  "ok": true,
  "service": "optimus",
  "timestamp": 1234567890,
  "sutradhar": {
    "connected": true,
    "agentsCount": 8,
    "error": null
  },
  "mongodb": {
    "connected": true,
    "latency": 5,
    "repositories": 25,
    "error": null
  },
  "convex": {
    "connected": true,
    "latency": 2
  },
  "optimusAgents": {
    "total": 19,
    "agents": [
      "AccessibilityAgent",
      "VoiceProfileAgent",
      "AuthAgent",
      "CourseAgent",
      "TutoringAgent",
      "QuizAgent",
      "CodeAgent",
      "ProgressAgent",
      "ImageAgent",
      "StudyPlanAgent",
      "NotificationAgent",
      "AdaptiveLearningAgent",
      "AnalyticsAgent",
      "GamificationAgent",
      "ContentGenerationAgent",
      "SocialAgent",
      "AssessmentAgent",
      "DoubtSolverAgent",
      "CounsellorAgent"
    ]
  }
}
```

**Status Codes:**
- `200`: All critical components healthy
- `503`: One or more critical components unhealthy
- `500`: Health check failed

---

### 2. MongoDB Health Check
**Endpoint:** `GET /health/mongodb`

**Description:** Detailed MongoDB connection and repository status.

**Response:**
```json
{
  "healthy": true,
  "latency": 5,
  "database": "masterbolt",
  "collections": 25,
  "repositories": 25,
  "repositoryNames": [
    "users",
    "courses",
    "lessons",
    "quizzes",
    "quizAttempts",
    "codeAssignments",
    "progress",
    "learningAnalytics",
    "learningSessions",
    "schedules",
    "forumPosts",
    "images",
    "codeSubmissions",
    "achievements",
    "pointsTransactions",
    "tutoringInteractions",
    "doubtInteractions",
    "counsellorInteractions",
    "accessibilitySettings",
    "voiceProfiles",
    "learningPaths",
    "generatedContent",
    "events",
    "voiceProfilePreferences",
    "learningPreferences",
    "skillAssessments",
    "recommendations",
    "leaderboards",
    "studyGroups",
    "studyGroupMembers",
    "forumReplies"
  ],
  "error": null,
  "timestamp": 1234567890
}
```

---

### 3. Convex Health Check
**Endpoint:** `GET /health/convex`

**Description:** Convex client configuration status.

**Response:**
```json
{
  "healthy": true,
  "configured": true,
  "url": "http://localhost:3210",
  "note": "Convex client is configured. Actual connectivity depends on Convex service availability.",
  "timestamp": 1234567890
}
```

**Note:** This checks if the Convex client is configured. Actual connectivity depends on the Convex service being available.

---

### 4. Sutradhar Health Check
**Endpoint:** `GET /health/sutradhar`

**Description:** Sutradhar orchestrator connection and agent status.

**Response:**
```json
{
  "connected": true,
  "agentsCount": 8,
  "agentIds": [
    "llm-agent",
    "retrieval-agent",
    "data-agent",
    "email-agent",
    "action-agent",
    "sentinel-agent",
    "pii-agent",
    "ocr-agent"
  ],
  "sampleAgentHealth": {
    "ok": true
  },
  "error": null,
  "timestamp": 1234567890
}
```

---

### 5. Repositories Health Check
**Endpoint:** `GET /health/repositories`

**Description:** MongoDB repositories availability and health.

**Response:**
```json
{
  "healthy": true,
  "repositories": 25,
  "repositoryNames": [
    "users",
    "courses",
    "lessons",
    ...
  ],
  "repositoryHealth": {
    "users": { "available": true },
    "courses": { "available": true },
    "lessons": { "available": true },
    ...
  },
  "timestamp": 1234567890
}
```

**Status Codes:**
- `200`: All repositories available
- `503`: Some repositories unavailable or MongoDB not connected
- `500`: Health check failed

---

## Optimus Agents

### Agent List Endpoint
**Endpoint:** `GET /agents`

**Description:** List all Optimus agents with their metadata.

**Response:**
```json
{
  "ok": true,
  "total": 19,
  "agents": [
    {
      "name": "AccessibilityAgent",
      "description": "...",
      "type": "AccessibilityAgent"
    },
    {
      "name": "VoiceProfileAgent",
      "description": "...",
      "type": "VoiceProfileAgent"
    },
    ...
  ]
}
```

**All 19 Agents:**
1. AccessibilityAgent
2. VoiceProfileAgent
3. AuthAgent
4. CourseAgent
5. TutoringAgent
6. QuizAgent
7. CodeAgent
8. ProgressAgent
9. ImageAgent
10. StudyPlanAgent
11. NotificationAgent
12. AdaptiveLearningAgent
13. AnalyticsAgent
14. GamificationAgent
15. ContentGenerationAgent
16. SocialAgent
17. AssessmentAgent
18. DoubtSolverAgent
19. CounsellorAgent

---

## Health Check Components

### Components Monitored

1. **Sutradhar Orchestrator**
   - Connection status
   - Registered agents count
   - Sample agent health

2. **MongoDB**
   - Connection status
   - Latency
   - Database name
   - Collections count
   - Repositories count and names

3. **Convex**
   - Client configuration
   - URL configuration

4. **Repositories**
   - Total count (25 repositories)
   - Individual repository availability
   - Repository names list

5. **Optimus Agents**
   - Total count (19 agents)
   - Agent names list

---

## Health Check Logic

### Critical Components
- **Sutradhar**: Critical - fails health check if unavailable
- **MongoDB**: Optional - doesn't fail health check if unavailable (graceful degradation)

### Optional Components
- **Convex**: Optional - doesn't fail health check if unavailable
- **Repositories**: Optional - depends on MongoDB

### Overall Health Status
- `ok: true` when all critical components are healthy
- `ok: false` when any critical component is unhealthy
- HTTP status code reflects overall health (200 = healthy, 503 = unhealthy)

---

## Usage Examples

### Check Overall Health
```bash
curl http://localhost:3888/health
```

### Check MongoDB Status
```bash
curl http://localhost:3888/health/mongodb
```

### Check Sutradhar Status
```bash
curl http://localhost:3888/health/sutradhar
```

### List All Agents
```bash
curl http://localhost:3888/agents
```

### Check Repositories
```bash
curl http://localhost:3888/health/repositories
```

---

## Monitoring Integration

These health check endpoints can be integrated with:
- **Kubernetes liveness/readiness probes**
- **Load balancer health checks**
- **Monitoring systems** (Prometheus, Datadog, etc.)
- **Alerting systems** (PagerDuty, etc.)

### Recommended Monitoring
- Monitor `/health` endpoint every 30 seconds
- Alert on 503 status codes
- Track latency metrics from health checks
- Monitor individual component health over time

---

## Troubleshooting

### Health Check Returns 503
1. Check Sutradhar connection: `GET /health/sutradhar`
2. Check MongoDB connection: `GET /health/mongodb`
3. Check logs for specific errors
4. Verify environment variables are set correctly

### MongoDB Not Available
- System continues with Convex-only mode
- Health check shows MongoDB as disconnected but doesn't fail overall health
- Repositories will be `null` until MongoDB connects

### Sutradhar Not Available
- Health check will fail (503)
- Most agent operations will fail
- System should not be considered healthy

---

## Future Enhancements

Potential improvements:
1. Add health check for individual agents
2. Add health check for specific repositories
3. Add performance metrics to health checks
4. Add health check history/trending
5. Add health check webhook notifications

---

## Changelog

### 2024-12-XX
- ✅ Added comprehensive main health check (`/health`)
- ✅ Enhanced MongoDB health check with repository information
- ✅ Added Convex health check endpoint
- ✅ Added Sutradhar health check endpoint
- ✅ Added Repositories health check endpoint
- ✅ Updated `/agents` endpoint to include all 19 agents
- ✅ Added timestamps to all health check responses
- ✅ Improved error handling and status codes
