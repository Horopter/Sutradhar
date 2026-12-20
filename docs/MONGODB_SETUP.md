# MongoDB Setup Guide - BCDR Optimized

## Overview

**Note**: MongoDB is configured as a **backup database**. Convex is the primary database. All operations try Convex first and fallback to MongoDB if Convex fails.

This document describes the MongoDB implementation for persisting all web operations data, including student profiles, settings, progress, and activity tracking.

## Architecture

### Database Structure

The MongoDB implementation mirrors the Convex schema with the following optimizations:

1. **Connection Pooling**: Optimized connection pool (5-50 connections)
2. **Replica Sets**: Support for high availability
3. **Indexing**: Comprehensive indexing strategy for performance
4. **Backup/Restore**: Automated backup and restore utilities
5. **Transactions**: Support for ACID transactions

### Collections

All collections from Convex schema are supported:

- `users` - User accounts and profiles
- `courses` - Course catalog
- `lessons` - Lesson content
- `quizzes` - Quiz definitions
- `quizAttempts` - Quiz attempts and scores
- `codeAssignments` - Coding assignments
- `codeSubmissions` - Code submissions
- `learningPaths` - Personalized learning paths
- `learningPreferences` - User learning preferences
- `skillAssessments` - Skill level assessments
- `recommendations` - Personalized recommendations
- `achievements` - Badges and achievements
- `points` - Points transaction history
- `leaderboards` - Leaderboard entries
- `learningAnalytics` - Daily learning analytics
- `learningSessions` - Learning session tracking
- `studyGroups` - Study group management
- `forumPosts` - Forum posts
- `forumReplies` - Forum replies
- `tutoringInteractions` - Tutoring agent interactions
- `doubts` - Doubt solver interactions
- `counsellorInteractions` - Counsellor agent interactions
- `accessibilitySettings` - User accessibility preferences
- `voiceProfiles` - Voice profile settings
- `voiceProfilePreferences` - Per-subject voice preferences
- `events` - Event tracking (with TTL)
- `progress` - User progress tracking

## Setup

### 1. Install MongoDB

```bash
# macOS
brew install mongodb-community

# Linux
sudo apt-get install mongodb

# Or use Docker
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

### 2. Configure Environment Variables

Add to `.env`:

```bash
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017
MONGODB_DATABASE=masterbolt

# Replica Set (optional, for production)
MONGODB_REPLICA_SET=true
MONGODB_READ_PREFERENCE=primaryPreferred
MONGODB_WRITE_CONCERN=majority
MONGODB_WRITE_TIMEOUT=5000
MONGODB_JOURNALED=true
```

### 3. Initialize Database

The database is automatically initialized when the Optimus server starts. Indexes are created automatically.

## BCDR Optimizations

### 1. Replication (High Availability)

For production, set up a replica set:

```bash
# Start MongoDB with replica set
mongod --replSet rs0 --port 27017

# Initialize replica set
mongosh
> rs.initiate({
    _id: "rs0",
    members: [
      { _id: 0, host: "localhost:27017" },
      { _id: 1, host: "localhost:27018" },
      { _id: 2, host: "localhost:27019" }
    ]
  })
```

### 2. Backup Strategy

#### Automated Backups

```typescript
import { BackupRestoreService } from './database/backup-restore';

// Create backup
const backupService = new BackupRestoreService(db, client);
await backupService.createBackup({
  outputDir: '/backups/mongodb',
  compress: true,
});

// Restore backup
await backupService.restoreBackup({
  backupPath: '/backups/mongodb/backup-2024-01-01',
  dropExisting: false,
});
```

#### Manual Backups

```bash
# Full backup
mongodump --uri="mongodb://localhost:27017" --db=masterbolt --out=/backups/mongodb

# Restore
mongorestore --uri="mongodb://localhost:27017" --db=masterbolt /backups/mongodb/masterbolt
```

### 3. Indexing Strategy

All collections have optimized indexes:
- Compound indexes for common query patterns
- Unique indexes for constraints
- TTL indexes for time-based data (events)
- Text indexes for search (forum posts)

Indexes are created automatically on startup.

### 4. Performance Optimizations

- **Connection Pooling**: 5-50 connections
- **Read Preferences**: Configurable (primary, secondary, nearest)
- **Write Concern**: Majority writes with journaling
- **Compression**: zlib, snappy, zstd
- **Query Optimization**: Projections, limits, indexes

### 5. Monitoring

Health check endpoint:

```bash
GET /health/mongodb
```

Returns:
```json
{
  "healthy": true,
  "latency": 5,
  "database": "masterbolt",
  "collections": 25
}
```

## Migration from Convex

The MongoDB implementation is designed to work alongside Convex. You can:

1. **Dual Write**: Write to both Convex and MongoDB
2. **Gradual Migration**: Migrate collections one at a time
3. **Read from MongoDB**: Switch reads to MongoDB when ready

## Usage

### In Agents

```typescript
import { getMongoClient, initRepositories } from './database';

// Initialize
const db = await initMongoDB();
const repos = initRepositories(db);

// Use repositories
const user = await repos.users.findByEmail('user@example.com');
const newUser = await repos.users.createGuest();
```

### Data Access Layer

All repositories extend `BaseRepository` and provide:
- `findOne(filter, options)`
- `findMany(filter, options)`
- `findById(id)`
- `insertOne(document)`
- `updateOne(filter, update)`
- `upsert(filter, document)`
- `deleteOne(filter)`
- `count(filter)`
- `exists(filter)`

## Backup Schedule

Recommended backup schedule:

- **Full Backup**: Daily at 2 AM
- **Incremental**: Every 6 hours
- **Retention**: Keep last 30 days
- **Offsite**: Weekly offsite backup

## Disaster Recovery

### Recovery Time Objective (RTO): < 1 hour
### Recovery Point Objective (RPO): < 15 minutes

1. **Automated Failover**: Replica sets provide automatic failover
2. **Point-in-Time Recovery**: Use oplog for point-in-time recovery
3. **Backup Testing**: Test restore procedures monthly

## Security

- Enable authentication: `mongod --auth`
- Use TLS/SSL for connections
- Implement role-based access control
- Encrypt data at rest
- Regular security audits

## Troubleshooting

### Connection Issues

```bash
# Check MongoDB status
mongosh --eval "db.adminCommand('ping')"

# Check connection pool
mongosh --eval "db.serverStatus().connections"
```

### Performance Issues

```bash
# Check slow queries
mongosh --eval "db.currentOp({'active': true, 'secs_running': {'$gt': 1}})"

# Analyze indexes
mongosh --eval "db.collection.getIndexes()"
```

## Next Steps

1. ✅ MongoDB client and connection setup
2. ✅ Index definitions
3. ✅ Base repository and users repository
4. ✅ Backup/restore utilities
5. ⏳ Create repositories for all collections
6. ⏳ Add migration utilities
7. ⏳ Add monitoring and alerting
8. ⏳ Set up automated backups

