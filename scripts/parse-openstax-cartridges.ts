#!/usr/bin/env ts-node

/**
 * OpenStax IMS Common Cartridge Parser
 * 
 * Parses IMS Common Cartridge (.imscc) and ZIP files from OpenStax
 * Extracts content and converts to markdown format for the app
 * Indexes content using retrieval service
 */

import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';
import * as xml2js from 'xml2js';
import { TextExtractor, ExtractedText } from './text-extractor';
import { DocumentStorage, StoredDocument } from './document-storage';

const execAsync = promisify(exec);
const parser = new xml2js.Parser();

interface CartridgeConfig {
  name: string;
  file: string;
  outputDir: string;
  courseSlug: string;
}

const CARTRIDGES: CartridgeConfig[] = [
  {
    name: 'Python Programming',
    file: 'openstax-introduction-to-python-programming-export.imscc',
    outputDir: 'Programming/Python',
    courseSlug: 'python-programming'
  },
  {
    name: 'US History',
    file: 'openstax-us-history-export_Ho0UKwW.imscc',
    outputDir: 'History/US-History',
    courseSlug: 'us-history'
  },
  {
    name: 'Physics',
    file: 'Canvas_Physics.zip',
    outputDir: 'Science/Physics',
    courseSlug: 'physics'
  },
  {
    name: 'Pre-algebra',
    file: 'Prealgebra_2e_Cartridge.zip',
    outputDir: 'Mathematics/Pre-algebra',
    courseSlug: 'pre-algebra'
  }
];

interface ParsedContent {
  title: string;
  body: string;
  html: string;
  plainText?: string;
  metadata?: Record<string, any>;
}

class OpenStaxCartridgeParser {
  private dataRepoPath: string;
  private tempDir: string;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.tempDir = path.join(dataRepoPath, '.temp-extraction');
  }

  /**
   * Extract cartridge archive
   */
  async extractCartridge(cartridgeFile: string): Promise<string> {
    const filePath = path.join(this.dataRepoPath, cartridgeFile);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Cartridge file not found: ${cartridgeFile}`);
    }

    const extractDir = path.join(this.tempDir, path.basename(cartridgeFile, path.extname(cartridgeFile)));
    
    // Clean up if exists
    if (fs.existsSync(extractDir)) {
      fs.rmSync(extractDir, { recursive: true, force: true });
    }
    fs.mkdirSync(extractDir, { recursive: true });

    // Extract using unzip
    try {
      await execAsync(`unzip -q "${filePath}" -d "${extractDir}"`);
      console.log(`✓ Extracted ${cartridgeFile} to ${extractDir}`);
      return extractDir;
    } catch (error: any) {
      throw new Error(`Failed to extract ${cartridgeFile}: ${error.message}`);
    }
  }

  /**
   * Parse IMS Common Cartridge manifest
   */
  async parseManifest(extractDir: string): Promise<any> {
    const manifestPath = path.join(extractDir, 'imsmanifest.xml');
    
    if (!fs.existsSync(manifestPath)) {
      // Try alternative locations
      const altPaths = [
        path.join(extractDir, 'course_settings', 'context.xml'),
        path.join(extractDir, 'course_settings', 'module_meta.xml')
      ];
      
      for (const altPath of altPaths) {
        if (fs.existsSync(altPath)) {
          const content = fs.readFileSync(altPath, 'utf-8');
          return await parser.parseStringPromise(content);
        }
      }
      
      throw new Error('Manifest file not found');
    }

    const manifestContent = fs.readFileSync(manifestPath, 'utf-8');
    return await parser.parseStringPromise(manifestContent);
  }

  /**
   * Extract content from XML files (handles web links to OpenStax content)
   */
  async extractContentFromXML(xmlPath: string): Promise<ParsedContent | null> {
    try {
      const xmlContent = fs.readFileSync(xmlPath, 'utf-8');
      const parsed = await parser.parseStringPromise(xmlContent);
      
      let title = '';
      let url = '';
      let html = '';
      
      // Handle IMS Common Cartridge webLink structure
      if (parsed.webLink) {
        const webLink = parsed.webLink;
        title = webLink.title?.[0] || webLink.title || '';
        url = webLink.url?.[0]?.$.href || webLink.url?.[0]?.href || '';
        
        // If we have a URL, fetch the content from OpenStax
        if (url) {
          try {
            html = await this.fetchOpenStaxContent(url);
          } catch (error: any) {
            console.warn(`Failed to fetch content from ${url}: ${error.message}`);
            // Create a placeholder with the link
            html = `<h1>${title}</h1><p><a href="${url}">View content on OpenStax</a></p>`;
          }
        }
      }
      // Handle other XML structures
      else if (parsed.item) {
        title = parsed.item.title?.[0] || parsed.item.title || '';
        html = parsed.item.text?.[0]?._ || parsed.item.text?.[0] || parsed.item.html?.[0] || '';
      } else if (parsed.page) {
        title = parsed.page.title?.[0] || parsed.page.title || '';
        html = parsed.page.body?.[0]?._ || parsed.page.body?.[0] || '';
      } else if (parsed.assignment) {
        title = parsed.assignment.title?.[0] || parsed.assignment.title || '';
        html = parsed.assignment.description?.[0]?._ || parsed.assignment.description?.[0] || '';
      } else if (parsed.quiz) {
        title = parsed.quiz.title?.[0] || parsed.quiz.title || '';
        html = parsed.quiz.description?.[0]?._ || parsed.quiz.description?.[0] || '';
      } else {
        // Generic extraction
        const keys = Object.keys(parsed);
        if (keys.length > 0) {
          const firstKey = keys[0];
          title = parsed[firstKey].title?.[0] || parsed[firstKey].title || '';
          html = parsed[firstKey].text?.[0]?._ || parsed[firstKey].text?.[0] || 
                 parsed[firstKey].body?.[0]?._ || parsed[firstKey].body?.[0] || '';
        }
      }

      if (!title) {
        return null;
      }

      // Extract plain text and markdown from HTML (optimized for FAISS)
      let extractedText: ExtractedText;
      if (html) {
        extractedText = TextExtractor.fromHTML(html, { preserveMarkdown: true });
      } else if (url) {
        // Placeholder content
        const placeholderHtml = `<h1>${title}</h1><p><a href="${url}">View content on OpenStax</a></p>`;
        extractedText = TextExtractor.fromHTML(placeholderHtml, { preserveMarkdown: true });
      } else {
        extractedText = TextExtractor.fromText(title);
      }

      return {
        title: title || path.basename(xmlPath, '.xml'),
        body: extractedText.markdown || extractedText.plainText,
        html: extractedText.html || html || `<h1>${title}</h1>`,
        plainText: extractedText.plainText,
        metadata: {
          ...extractedText.metadata,
          ...(url ? { sourceUrl: url } : {})
        }
      };
    } catch (error: any) {
      console.warn(`Failed to parse XML ${xmlPath}: ${error.message}`);
      return null;
    }
  }

  /**
   * Fetch content from OpenStax URL with rate limiting
   */
  private lastFetchTime = 0;
  private readonly FETCH_DELAY_MS = 1000; // 1 second between fetches

  async fetchOpenStaxContent(url: string): Promise<string> {
    // Rate limiting: wait if we fetched too recently
    const now = Date.now();
    const timeSinceLastFetch = now - this.lastFetchTime;
    if (timeSinceLastFetch < this.FETCH_DELAY_MS) {
      await new Promise(resolve => setTimeout(resolve, this.FETCH_DELAY_MS - timeSinceLastFetch));
    }
    this.lastFetchTime = Date.now();

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; OpenStax-Parser/1.0)'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const html = await response.text();
      
      // Extract main content from OpenStax page
      // OpenStax pages typically have content in specific divs
      // Try multiple patterns to find the main content
      const patterns = [
        /<main[^>]*>([\s\S]*?)<\/main>/i,
        /<article[^>]*>([\s\S]*?)<\/article>/i,
        /<div[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
        /<div[^>]*id="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
        /<div[^>]*class="[^"]*main[^"]*"[^>]*>([\s\S]*?)<\/div>/i
      ];
      
      for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match && match[1]) {
          return match[1];
        }
      }

      // Fallback: return body content
      const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      return bodyMatch ? bodyMatch[1] : html;
    } catch (error: any) {
      throw new Error(`Failed to fetch OpenStax content: ${error.message}`);
    }
  }

  /**
   * Parse module metadata to get organized structure
   */
  async parseModuleMetadata(extractDir: string): Promise<Map<string, { title: string; url: string; position: number }>> {
    const moduleMap = new Map<string, { title: string; url: string; position: number }>();
    const moduleMetaPath = path.join(extractDir, 'course_settings', 'module_meta.xml');
    
    if (!fs.existsSync(moduleMetaPath)) {
      return moduleMap;
    }

    try {
      const xmlContent = fs.readFileSync(moduleMetaPath, 'utf-8');
      const parsed = await parser.parseStringPromise(xmlContent);
      
      if (parsed.modules && parsed.modules.module) {
        const modules = Array.isArray(parsed.modules.module) ? parsed.modules.module : [parsed.modules.module];
        
        for (const module of modules) {
          if (module.items && module.items.item) {
            const items = Array.isArray(module.items.item) ? module.items.item : [module.items.item];
            
            for (const item of items) {
              const identifier = item.identifierref?.[0] || item.identifier?.[0];
              const title = item.title?.[0] || '';
              const url = item.url?.[0] || '';
              const position = parseInt(item.position?.[0] || '0', 10);
              
              if (identifier && title) {
                moduleMap.set(identifier, { title, url, position });
              }
            }
          }
        }
      }
    } catch (error: any) {
      console.warn(`Failed to parse module metadata: ${error.message}`);
    }

    return moduleMap;
  }

  /**
   * Find and parse all content items in extracted directory
   */
  async findAndParseContent(extractDir: string): Promise<ParsedContent[]> {
    const contents: ParsedContent[] = [];
    
    // Parse module metadata for better organization
    const moduleMap = await this.parseModuleMetadata(extractDir);
    console.log(`✓ Parsed ${moduleMap.size} module items`);
    
    // Find all XML files (excluding manifest and settings)
    const findXMLFiles = (dir: string): string[] => {
      const files: string[] = [];
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          // Skip certain directories
          if (!['course_settings', 'web_resources', '__MACOSX'].includes(entry.name)) {
            files.push(...findXMLFiles(fullPath));
          }
        } else if (entry.isFile() && entry.name.endsWith('.xml')) {
          // Skip manifest and settings files
          if (!['imsmanifest.xml', 'context.xml', 'course_settings.xml', 'module_meta.xml'].includes(entry.name)) {
            files.push(fullPath);
          }
        }
      }
      
      return files;
    };

    const xmlFiles = findXMLFiles(extractDir);
    console.log(`Found ${xmlFiles.length} XML content files`);

    // Sort files by position if we have module metadata
    const sortedFiles = xmlFiles.sort((a, b) => {
      const aId = path.basename(a, '.xml');
      const bId = path.basename(b, '.xml');
      const aMeta = moduleMap.get(aId);
      const bMeta = moduleMap.get(bId);
      
      if (aMeta && bMeta) {
        return aMeta.position - bMeta.position;
      }
      return a.localeCompare(b);
    });

    for (const xmlFile of sortedFiles) {
      const content = await this.extractContentFromXML(xmlFile);
      if (content && (content.body || content.html)) {
        // Enhance with module metadata if available
        const fileId = path.basename(xmlFile, '.xml');
        const moduleMeta = moduleMap.get(fileId);
        if (moduleMeta && moduleMeta.url && !content.metadata?.sourceUrl) {
          content.metadata = { ...content.metadata, sourceUrl: moduleMeta.url };
        }
        
        contents.push(content);
      }
    }

    return contents;
  }

  /**
   * Save parsed content in dual format:
   * 1. JSON format (for FAISS indexing) - optimized with plain text chunks
   * 2. Markdown format (for human-readable display)
   */
  async saveLessons(contents: ParsedContent[], outputDir: string, courseName: string, courseSlug: string): Promise<{ jsonFiles: string[]; markdownFiles: string[] }> {
    const fullOutputDir = path.join(this.dataRepoPath, outputDir);
    const jsonDir = path.join(fullOutputDir, '.faiss');
    fs.mkdirSync(fullOutputDir, { recursive: true });
    fs.mkdirSync(jsonDir, { recursive: true });

    const jsonFiles: string[] = [];
    const markdownFiles: string[] = [];

    contents.forEach((content, index) => {
      const lessonNumber = String(index + 1).padStart(2, '0');
      const sanitizedTitle = content.title
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .replace(/\s+/g, '_')
        .substring(0, 50);
      
      const baseFilename = `Lesson_${lessonNumber}_${sanitizedTitle}`;
      
      // Create extracted text object
      const extractedText: ExtractedText = {
        plainText: content.plainText || TextExtractor.fromText(content.body).plainText,
        markdown: content.body,
        html: content.html,
        metadata: {
          format: content.metadata?.format || 'html',
          title: content.title,
          ...content.metadata
        }
      };

      // Create stored document (optimized for FAISS)
      const storedDoc = DocumentStorage.createDocument(extractedText, {
        id: `${courseSlug}-${baseFilename}`,
        title: content.title,
        source: path.join(outputDir, `${baseFilename}.md`),
        courseSlug,
        courseName,
        lessonId: baseFilename,
        contentType: 'lesson',
        sourceUrl: content.metadata?.sourceUrl
      }, {
        chunkSize: 1000,
        chunkOverlap: 200,
        preserveMarkdown: true
      });

      // Save JSON format (for FAISS)
      const jsonPath = path.join(jsonDir, `${baseFilename}.json`);
      DocumentStorage.saveDocument(storedDoc, jsonPath);
      jsonFiles.push(jsonPath);

      // Save Markdown format (for display)
      const mdPath = path.join(fullOutputDir, `${baseFilename}.md`);
      DocumentStorage.saveMarkdown(storedDoc, mdPath);
      markdownFiles.push(mdPath);

      console.log(`  ✓ Saved: ${baseFilename}.md (${storedDoc.stats.chunkCount} chunks)`);
    });

    return { jsonFiles, markdownFiles };
  }

  /**
   * Index content using retrieval service (FAISS-optimized format)
   */
  async indexContent(jsonFiles: string[], courseSlug: string): Promise<void> {
    console.log(`\n📚 Indexing content for FAISS/vector search...`);
    
    // Load all stored documents and convert to FAISS format
    const allChunks: Array<{
      id: string;
      text: string;
      source: string;
      metadata: Record<string, any>;
    }> = [];

    for (const jsonFile of jsonFiles) {
      try {
        const storedDoc = DocumentStorage.loadDocument(jsonFile);
        const chunks = DocumentStorage.toFAISSFormat(storedDoc);
        allChunks.push(...chunks);
      } catch (error: any) {
        console.warn(`  ⚠ Failed to load ${jsonFile}: ${error.message}`);
      }
    }

    console.log(`  ✓ Prepared ${allChunks.length} chunks from ${jsonFiles.length} documents`);

    const documents = allChunks;

    // Index via Optimus API (maintains proper layer separation)
    // Script → Optimus API → Sutradhar Orchestrator → Retrieval Agent
    const optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:4001';
    
    try {
      const response = await fetch(`${optimusUrl}/admin/seed/index`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documents
        })
      });

      if (response.ok) {
        const result = await response.json() as { indexed?: number; ok?: boolean };
        console.log(`✓ Indexed ${result.indexed || documents.length} documents via Optimus → Sutradhar`);
      } else {
        console.warn(`⚠ Failed to index via Optimus: ${response.statusText}`);
        console.log(`  (Content saved to files, but not indexed. Start Optimus and Sutradhar to index.)`);
      }
    } catch (error: any) {
      console.warn(`⚠ Failed to connect to Optimus for indexing: ${error.message}`);
      console.log(`  (Content saved to files. Start Optimus and Sutradhar to index.)`);
    }
  }

  /**
   * Parse a single cartridge
   */
  async parseCartridge(config: CartridgeConfig): Promise<void> {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Parsing: ${config.name}`);
    console.log(`File: ${config.file}`);
    console.log(`Output: ${config.outputDir}`);
    console.log(`${'='.repeat(60)}\n`);

    try {
      // Extract
      const extractDir = await this.extractCartridge(config.file);
      
      // Parse manifest (optional, for structure understanding)
      try {
        await this.parseManifest(extractDir);
        console.log('✓ Parsed manifest');
      } catch (error) {
        console.log('⚠ Manifest not found, continuing with content extraction...');
      }

      // Extract content
      const contents = await this.findAndParseContent(extractDir);
      console.log(`\n✓ Extracted ${contents.length} content items`);

      if (contents.length === 0) {
        console.warn('⚠ No content found in cartridge');
        return;
      }

      // Save lessons (both JSON for FAISS and Markdown for display)
      const { jsonFiles, markdownFiles } = await this.saveLessons(contents, config.outputDir, config.name, config.courseSlug);
      console.log(`\n✓ Saved ${markdownFiles.length} lessons to ${config.outputDir}`);
      console.log(`✓ Saved ${jsonFiles.length} FAISS-optimized JSON files to ${config.outputDir}/.faiss`);

      // Index content (using JSON files with plain text chunks)
      await this.indexContent(jsonFiles, config.courseSlug);

      // Cleanup
      fs.rmSync(extractDir, { recursive: true, force: true });
      console.log(`\n✓ Cleaned up temporary files`);

    } catch (error: any) {
      console.error(`\n❌ Error parsing ${config.name}:`, error.message);
      throw error;
    }
  }

  /**
   * Parse all cartridges
   */
  async parseAll(): Promise<void> {
    console.log('🚀 Starting OpenStax Cartridge Parser\n');
    
    // Create temp directory
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true });
    }

    for (const config of CARTRIDGES) {
      try {
        await this.parseCartridge(config);
      } catch (error: any) {
        console.error(`Failed to parse ${config.name}:`, error.message);
        // Continue with next cartridge
      }
    }

    // Cleanup temp directory
    if (fs.existsSync(this.tempDir)) {
      fs.rmSync(this.tempDir, { recursive: true, force: true });
    }

    console.log('\n✅ All cartridges processed!');
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const parser = new OpenStaxCartridgeParser(dataRepoPath);
  
  // Check if a specific cartridge name was provided
  const cartridgeName = process.argv[2];
  
  if (cartridgeName) {
    // Parse single cartridge
    const config = CARTRIDGES.find(c => 
      c.name.toLowerCase().replace(/\s+/g, '-') === cartridgeName.toLowerCase() ||
      c.courseSlug === cartridgeName.toLowerCase() ||
      c.name.toLowerCase() === cartridgeName.toLowerCase()
    );
    
    if (!config) {
      console.error(`Cartridge not found: ${cartridgeName}`);
      console.log('\nAvailable cartridges:');
      CARTRIDGES.forEach(c => console.log(`  - ${c.name} (${c.courseSlug})`));
      process.exit(1);
    }
    
    console.log(`\n🎯 Parsing single cartridge: ${config.name}\n`);
    await parser.parseCartridge(config);
  } else {
    // Parse all cartridges
    await parser.parseAll();
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { OpenStaxCartridgeParser };

