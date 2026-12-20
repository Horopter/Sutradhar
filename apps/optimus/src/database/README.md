# MongoDB Database Layer

## Overview

This directory contains the MongoDB implementation for persisting all web operations data.

## Structure

```
database/
├── mongodb-client.ts       # MongoDB connection client with BCDR optimizations
├── schema/
│   └── indexes.ts         # Index definitions for all collections
├── dal/                    # Data Access Layer
│   ├── base-repository.ts  # Base repository with common operations
│   ├── users-repository.ts # Users repository
│   └── index.ts           # Repository exports
├── backup-restore.ts       # Backup and restore utilities
└── README.md              # This file
```

## Usage

### Initialize Database

```typescript
import { initMongoDB, getMongoClient } from './database/mongodb-client';
import { initRepositories } from './database/dal';

// Initialize connection
const db = await initMongoDB();

// Get repositories
const repos = initRepositories(db);

// Use repositories
const user = await repos.users.findByEmail('user@example.com');
```

### Create Backup

```typescript
import { BackupRestoreService } from './database/backup-restore';
import { getMongoClient } from './database/mongodb-client';

const client = getMongoClient();
const db = client.getDatabase();
const backupService = new BackupRestoreService(db, client.client);

await backupService.createBackup({
  outputDir: '/backups/mongodb',
  compress: true,
});
```

## Collections

All collections from Convex schema are supported. Repositories can be created by extending `BaseRepository`.

## Next Steps

1. Create repositories for remaining collections
2. Add migration utilities
3. Add data validation
4. Add monitoring and alerting

