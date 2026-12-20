/**
 * Document Storage Format - Optimized for FAISS/Vector Search
 * 
 * Stores documents in a format that:
 * - Separates plain text (for embeddings) from formatted content (for display)
 * - Includes comprehensive metadata for filtering
 * - Supports chunking for long documents
 * - Works with multiple source formats (HTML, XML, PDF, PPTX, etc.)
 */

import * as fs from 'fs';
import * as path from 'path';
import { ExtractedText, TextExtractor } from './text-extractor';

export interface DocumentChunk {
  id: string;
  text: string;                    // Plain text for FAISS embedding
  chunkIndex: number;
  chunkTotal: number;
  startChar?: number;
  endChar?: number;
}

export interface DocumentMetadata {
  // Core metadata
  id: string;
  title: string;
  source: string;                   // File path or URL
  sourceFormat: 'html' | 'xml' | 'text' | 'markdown' | 'pdf' | 'pptx' | 'docx' | 'unknown';
  
  // Course/Lesson metadata
  courseSlug?: string;
  lessonId?: string;
  courseName?: string;
  
  // Content metadata
  contentType?: 'lesson' | 'quiz' | 'assignment' | 'summary' | 'index' | 'other';
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  
  // Source metadata
  sourceUrl?: string;
  originalFormat?: string;
  extractedAt?: string;
  
  // Additional metadata
  [key: string]: any;
}

export interface StoredDocument {
  // For FAISS indexing
  chunks: DocumentChunk[];
  
  // For display/rendering
  markdown?: string;
  html?: string;
  
  // Metadata
  metadata: DocumentMetadata;
  
  // Statistics
  stats: {
    totalChars: number;
    totalWords: number;
    chunkCount: number;
  };
}

export class DocumentStorage {
  /**
   * Create a stored document from extracted text
   */
  static createDocument(
    text: ExtractedText,
    metadata: Partial<DocumentMetadata>,
    options: {
      chunkSize?: number;
      chunkOverlap?: number;
      preserveMarkdown?: boolean;
    } = {}
  ): StoredDocument {
    const docId = metadata.id || `doc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const title = metadata.title || 'Untitled';
    
    // Chunk the plain text for FAISS
    const chunks = TextExtractor.chunkText(text.plainText, {
      maxChunkSize: options.chunkSize || 1000,
      overlap: options.chunkOverlap || 200,
      preserveSentences: true
    });

    // Create chunk documents
    const chunkDocs: DocumentChunk[] = chunks.map((chunkText, index) => {
      const startChar = text.plainText.indexOf(chunkText);
      return {
        id: `${docId}-chunk-${index}`,
        text: chunkText,
        chunkIndex: index,
        chunkTotal: chunks.length,
        startChar: startChar >= 0 ? startChar : undefined,
        endChar: startChar >= 0 ? startChar + chunkText.length : undefined
      };
    });

    // Count words (approximate)
    const wordCount = text.plainText.split(/\s+/).filter(w => w.length > 0).length;

    const fullMetadata: DocumentMetadata = {
      id: docId,
      title,
      source: metadata.source || '',
      sourceFormat: text.metadata.format,
      ...metadata,
      extractedAt: new Date().toISOString()
    };

    const stored: StoredDocument = {
      chunks: chunkDocs,
      metadata: fullMetadata,
      stats: {
        totalChars: text.plainText.length,
        totalWords: wordCount,
        chunkCount: chunks.length
      }
    };

    // Add formatted content if available
    if (options.preserveMarkdown && text.markdown) {
      stored.markdown = text.markdown;
    }
    if (text.html) {
      stored.html = text.html;
    }

    return stored;
  }

  /**
   * Save document to JSON file (for FAISS indexing)
   */
  static saveDocument(doc: StoredDocument, outputPath: string): void {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(outputPath, JSON.stringify(doc, null, 2), 'utf-8');
  }

  /**
   * Load document from JSON file
   */
  static loadDocument(filePath: string): StoredDocument {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * Convert stored document to FAISS index format
   * Returns array of documents ready for FAISS indexing
   */
  static toFAISSFormat(doc: StoredDocument): Array<{
    id: string;
    text: string;
    source: string;
    metadata: Record<string, any>;
  }> {
    return doc.chunks.map(chunk => ({
      id: chunk.id,
      text: chunk.text,
      source: doc.metadata.source,
      metadata: {
        ...doc.metadata,
        chunkIndex: chunk.chunkIndex,
        chunkTotal: chunk.chunkTotal,
        startChar: chunk.startChar,
        endChar: chunk.endChar
      }
    }));
  }

  /**
   * Save markdown version for human-readable display
   */
  static saveMarkdown(doc: StoredDocument, outputPath: string): void {
    if (!doc.markdown) {
      // Fallback: use plain text with title
      const content = `# ${doc.metadata.title}\n\n${doc.chunks.map(c => c.text).join('\n\n')}`;
      fs.writeFileSync(outputPath, content, 'utf-8');
      return;
    }

    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(outputPath, doc.markdown, 'utf-8');
  }

  /**
   * Batch convert documents to FAISS format
   */
  static batchToFAISSFormat(docs: StoredDocument[]): Array<{
    id: string;
    text: string;
    source: string;
    metadata: Record<string, any>;
  }> {
    const result: Array<{
      id: string;
      text: string;
      source: string;
      metadata: Record<string, any>;
    }> = [];

    for (const doc of docs) {
      result.push(...this.toFAISSFormat(doc));
    }

    return result;
  }
}

