#!/usr/bin/env ts-node

/**
 * Index All Content Script
 * 
 * Loads all FAISS-optimized JSON files and indexes them into the vector database
 * via Optimus → Sutradhar → Retrieval Agent
 */

import * as fs from 'fs';
import * as path from 'path';
import { DocumentStorage } from './document-storage';

interface IndexStats {
  totalDocuments: number;
  totalChunks: number;
  courses: Record<string, { documents: number; chunks: number }>;
}

class ContentIndexer {
  private dataRepoPath: string;
  private optimusUrl: string;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:4001';
  }

  /**
   * Find all FAISS JSON files
   */
  private findFAISSFiles(): string[] {
    const files: string[] = [];
    
    const findInDir = (dir: string): void => {
      if (!fs.existsSync(dir)) return;
      
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          if (entry.name === '.faiss') {
            // Found .faiss directory, get all JSON files
            const jsonFiles = fs.readdirSync(fullPath)
              .filter(f => f.endsWith('.json'))
              .map(f => path.join(fullPath, f));
            files.push(...jsonFiles);
          } else {
            findInDir(fullPath);
          }
        }
      }
    };

    findInDir(this.dataRepoPath);
    return files;
  }

  /**
   * Load and prepare all documents for indexing
   */
  private async loadAllDocuments(): Promise<{
    chunks: Array<{ id: string; text: string; source: string; metadata: Record<string, any> }>;
    stats: IndexStats;
  }> {
    const jsonFiles = this.findFAISSFiles();
    console.log(`\n📚 Found ${jsonFiles.length} FAISS-optimized JSON files\n`);

    const allChunks: Array<{
      id: string;
      text: string;
      source: string;
      metadata: Record<string, any>;
    }> = [];

    const stats: IndexStats = {
      totalDocuments: 0,
      totalChunks: 0,
      courses: {}
    };

    for (const jsonFile of jsonFiles) {
      try {
        const storedDoc = DocumentStorage.loadDocument(jsonFile);
        const chunks = DocumentStorage.toFAISSFormat(storedDoc);
        allChunks.push(...chunks);

        const courseSlug = storedDoc.metadata.courseSlug || 'unknown';
        if (!stats.courses[courseSlug]) {
          stats.courses[courseSlug] = { documents: 0, chunks: 0 };
        }
        stats.courses[courseSlug].documents++;
        stats.courses[courseSlug].chunks += chunks.length;

        stats.totalDocuments++;
        stats.totalChunks += chunks.length;
      } catch (error: any) {
        console.warn(`  ⚠ Failed to load ${jsonFile}: ${error.message}`);
      }
    }

    return { chunks: allChunks, stats };
  }

  /**
   * Index all content via Optimus API
   */
  async indexAll(): Promise<void> {
    console.log('🚀 Starting content indexing...\n');

    // Check if Optimus is running
    try {
      const healthCheck = await fetch(`${this.optimusUrl}/health`);
      if (!healthCheck.ok) {
        console.error('⚠ Optimus backend is not running. Start it with: cd apps/optimus && npm run dev');
        process.exit(1);
      }
      console.log('✓ Optimus backend is running');
    } catch (error) {
      console.error('⚠ Cannot connect to Optimus backend. Start it with: cd apps/optimus && npm run dev');
      process.exit(1);
    }

    // Load all documents
    const { chunks, stats } = await this.loadAllDocuments();

    if (chunks.length === 0) {
      console.error('❌ No content found to index. Run the parser first: npm run parse-cartridge <course>');
      process.exit(1);
    }

    console.log(`\n📊 Indexing Statistics:`);
    console.log(`  Total Documents: ${stats.totalDocuments}`);
    console.log(`  Total Chunks: ${stats.totalChunks}`);
    console.log(`  Courses:`);
    Object.entries(stats.courses).forEach(([course, data]) => {
      console.log(`    - ${course}: ${data.documents} docs, ${data.chunks} chunks`);
    });

    // Index in batches (to avoid overwhelming the system)
    const BATCH_SIZE = 100;
    const batches: Array<typeof chunks> = [];
    
    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      batches.push(chunks.slice(i, i + BATCH_SIZE));
    }

    console.log(`\n📦 Indexing ${batches.length} batches of up to ${BATCH_SIZE} chunks each...\n`);

    let totalIndexed = 0;
    let failedBatches = 0;

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const batchNum = i + 1;
      
      console.log(`  Batch ${batchNum}/${batches.length} (${batch.length} chunks)...`);

      try {
        const response = await fetch(`${this.optimusUrl}/admin/seed/index`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            documents: batch
          })
        });

        if (response.ok) {
          const result = await response.json() as { indexed?: number; ok?: boolean };
          const indexed = result.indexed || batch.length;
          totalIndexed += indexed;
          console.log(`    ✓ Indexed ${indexed} chunks`);
        } else {
          const errorText = await response.text();
          console.warn(`    ⚠ Batch ${batchNum} failed: ${response.statusText}`);
          failedBatches++;
        }
      } catch (error: any) {
        console.warn(`    ⚠ Batch ${batchNum} error: ${error.message}`);
        failedBatches++;
      }

      // Small delay between batches
      if (i < batches.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    console.log(`\n${'='.repeat(60)}`);
    console.log(`✅ Indexing Complete!`);
    console.log(`  Total Chunks: ${stats.totalChunks}`);
    console.log(`  Successfully Indexed: ${totalIndexed}`);
    console.log(`  Failed Batches: ${failedBatches}`);
    console.log(`${'='.repeat(60)}\n`);

    if (totalIndexed > 0) {
      console.log('🎉 Content is now searchable via vector database!');
    } else {
      console.log('⚠ No content was indexed. Check Optimus and Sutradhar logs.');
    }
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const indexer = new ContentIndexer(dataRepoPath);
  await indexer.indexAll();
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { ContentIndexer };

