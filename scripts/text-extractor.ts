/**
 * Text Extractor - Extracts plain text from various formats
 * Optimized for FAISS/vector search embeddings
 */

// @ts-ignore - turndown uses CommonJS export
const TurndownService = require('turndown');
import * as fs from 'fs';

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
});

export interface ExtractedText {
  plainText: string;      // Plain text for FAISS embeddings
  markdown?: string;      // Markdown for human-readable display
  html?: string;          // Original HTML if available
  metadata: {
    format: 'html' | 'xml' | 'text' | 'markdown' | 'pdf' | 'pptx' | 'docx' | 'unknown';
    sourceType?: string;
    title?: string;
    [key: string]: any;
  };
}

export class TextExtractor {
  /**
   * Extract plain text from HTML
   * Removes all HTML tags and converts to clean plain text
   */
  static fromHTML(html: string, options?: { preserveMarkdown?: boolean }): ExtractedText {
    // Remove script and style tags
    let cleanHtml = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
    cleanHtml = cleanHtml.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    
    // Extract plain text (remove all HTML tags)
    const plainText = cleanHtml
      .replace(/<[^>]+>/g, ' ')           // Remove HTML tags
      .replace(/&nbsp;/g, ' ')            // Replace &nbsp;
      .replace(/&amp;/g, '&')             // Replace &amp;
      .replace(/&lt;/g, '<')              // Replace &lt;
      .replace(/&gt;/g, '>')              // Replace &gt;
      .replace(/&quot;/g, '"')            // Replace &quot;
      .replace(/&#39;/g, "'")             // Replace &#39;
      .replace(/&[a-z]+;/gi, ' ')         // Replace other entities
      .replace(/\s+/g, ' ')               // Normalize whitespace
      .trim();

    const result: ExtractedText = {
      plainText,
      html: cleanHtml,
      metadata: { format: 'html' }
    };

    if (options?.preserveMarkdown) {
      result.markdown = turndown.turndown(cleanHtml);
    }

    return result;
  }

  /**
   * Extract plain text from XML
   */
  static fromXML(xml: string, options?: { preserveMarkdown?: boolean }): ExtractedText {
    // Remove XML tags but preserve text content
    let plainText = xml
      .replace(/<[^>]+>/g, ' ')           // Remove XML tags
      .replace(/&nbsp;/g, ' ')            // Replace entities
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&[a-z]+;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const result: ExtractedText = {
      plainText,
      metadata: { format: 'xml' }
    };

    // Try to convert XML to HTML-like structure for markdown
    if (options?.preserveMarkdown) {
      try {
        // Simple XML to HTML conversion for common elements
        let htmlLike = xml
          .replace(/<title>/gi, '<h1>')
          .replace(/<\/title>/gi, '</h1>')
          .replace(/<heading>/gi, '<h2>')
          .replace(/<\/heading>/gi, '</h2>')
          .replace(/<para>/gi, '<p>')
          .replace(/<\/para>/gi, '</p>')
          .replace(/<text>/gi, '<p>')
          .replace(/<\/text>/gi, '</p>');
        
        result.markdown = turndown.turndown(htmlLike);
        result.html = htmlLike;
      } catch (error) {
        // Fallback to plain text
        result.markdown = plainText;
      }
    }

    return result;
  }

  /**
   * Extract plain text from Markdown
   */
  static fromMarkdown(markdown: string): ExtractedText {
    // Remove markdown syntax to get plain text
    const plainText = markdown
      .replace(/^#{1,6}\s+/gm, '')        // Remove headers
      .replace(/\*\*([^*]+)\*\*/g, '$1')  // Remove bold
      .replace(/\*([^*]+)\*/g, '$1')     // Remove italic
      .replace(/`([^`]+)`/g, '$1')       // Remove inline code
      .replace(/```[\s\S]*?```/g, '')    // Remove code blocks
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // Remove links, keep text
      .replace(/!\[([^\]]*)\]\([^\)]+\)/g, '')  // Remove images
      .replace(/^[-*+]\s+/gm, '')        // Remove list markers
      .replace(/^\d+\.\s+/gm, '')        // Remove numbered list markers
      .replace(/>\s+/g, '')              // Remove blockquotes
      .replace(/\n{3,}/g, '\n\n')        // Normalize line breaks
      .replace(/\s+/g, ' ')               // Normalize whitespace
      .trim();

    return {
      plainText,
      markdown,
      metadata: { format: 'markdown' }
    };
  }

  /**
   * Extract plain text from plain text (cleanup)
   */
  static fromText(text: string): ExtractedText {
    const plainText = text
      .replace(/\s+/g, ' ')
      .trim();

    return {
      plainText,
      metadata: { format: 'text' }
    };
  }

  /**
   * Chunk text for FAISS (optimal chunk size for embeddings)
   * FAISS works best with chunks of 200-500 tokens (~150-400 words)
   */
  static chunkText(
    text: string,
    options: {
      maxChunkSize?: number;      // Max characters per chunk (default: 1000)
      overlap?: number;            // Overlap between chunks (default: 200)
      preserveSentences?: boolean; // Try to preserve sentence boundaries
    } = {}
  ): string[] {
    const maxChunkSize = options.maxChunkSize || 1000;
    const overlap = options.overlap || 200;
    const preserveSentences = options.preserveSentences !== false;

    if (text.length <= maxChunkSize) {
      return [text];
    }

    const chunks: string[] = [];
    let start = 0;

    while (start < text.length) {
      let end = start + maxChunkSize;

      if (end >= text.length) {
        // Last chunk
        chunks.push(text.substring(start).trim());
        break;
      }

      if (preserveSentences) {
        // Try to break at sentence boundary
        const sentenceEnd = text.lastIndexOf('.', end);
        const questionEnd = text.lastIndexOf('?', end);
        const exclamationEnd = text.lastIndexOf('!', end);
        
        const lastSentenceEnd = Math.max(sentenceEnd, questionEnd, exclamationEnd);
        
        if (lastSentenceEnd > start + maxChunkSize * 0.5) {
          // Found a sentence boundary, use it
          end = lastSentenceEnd + 1;
        }
      }

      chunks.push(text.substring(start, end).trim());
      
      // Move start forward with overlap
      start = end - overlap;
    }

    return chunks.filter(chunk => chunk.length > 0);
  }

  /**
   * Extract from file based on extension
   */
  static fromFile(filePath: string): ExtractedText {
    const content = fs.readFileSync(filePath, 'utf-8');
    const ext = filePath.split('.').pop()?.toLowerCase();

    switch (ext) {
      case 'html':
      case 'htm':
        return this.fromHTML(content, { preserveMarkdown: true });
      case 'xml':
        return this.fromXML(content, { preserveMarkdown: true });
      case 'md':
      case 'markdown':
        return this.fromMarkdown(content);
      case 'txt':
        return this.fromText(content);
      default:
        // Try to detect format
        if (content.trim().startsWith('<')) {
          if (content.includes('<!DOCTYPE') || content.includes('<html')) {
            return this.fromHTML(content, { preserveMarkdown: true });
          }
          return this.fromXML(content, { preserveMarkdown: true });
        }
        return this.fromText(content);
    }
  }
}

