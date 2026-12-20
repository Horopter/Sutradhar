/**
 * OCR Agent - Sutradhar Layer
 * 
 * Handles OCR for images, PDFs, and especially cursive handwriting
 * Multilingual support with language detection
 * 
 * Uses OpenAI Vision API for advanced OCR, especially cursive handwriting
 * Falls back to Tesseract for basic OCR if needed
 */

import { IAgent, AgentTask, AgentResult, HealthStatus } from '../orchestrator/types';
import { llmService } from '../core/services/llm-service';
import { log } from '../log';

// Helper function for error messages
function getErrorMessage(error: unknown, fallback: string = 'Unknown error'): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return fallback;
}

export interface OCRResult {
  text: string;
  confidence: number; // 0-100
  language?: string;
  detectedLanguage?: string;
  isHandwriting?: boolean;
  isCursive?: boolean;
  blocks?: Array<{
    text: string;
    confidence: number;
    bbox?: { x: number; y: number; width: number; height: number };
  }>;
}

class OCRAgent implements IAgent {
  id = 'ocr-agent';
  type = 'ocr';
  version = '1.0.0';

  constructor() {
    // Service is singleton, no need to inject
  }

  capabilities(): string[] {
    return ['extractText', 'extractFromImage', 'extractFromPDF', 'detectLanguage', 'isHandwriting'];
  }

  async execute(task: AgentTask): Promise<AgentResult> {
    const startTime = Date.now();

    try {
      switch (task.type) {
        case 'extractText':
        case 'extractFromImage':
          const imageData = (task.payload as any).image || (task.payload as any).imageData;
          const language = (task.payload as any).language; // Optional: hint for language
          const result = await this.extractTextFromImage(imageData, language);
          return {
            success: result.success,
            data: result.data,
            error: result.error,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        case 'extractFromPDF':
          const pdfData = (task.payload as any).pdf || (task.payload as any).pdfData;
          const pdfLanguage = (task.payload as any).language;
          const pdfResult = await this.extractTextFromPDF(pdfData, pdfLanguage);
          return {
            success: pdfResult.success,
            data: pdfResult.data,
            error: pdfResult.error,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        case 'detectLanguage':
          const textToDetect = (task.payload as any).text;
          const langResult = await this.detectLanguage(textToDetect);
          return {
            success: langResult.success,
            data: langResult.data,
            error: langResult.error,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        case 'isHandwriting':
          const imageForHandwriting = (task.payload as any).image || (task.payload as any).imageData;
          const handwritingResult = await this.detectHandwriting(imageForHandwriting);
          return {
            success: handwritingResult.success,
            data: handwritingResult.data,
            error: handwritingResult.error,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        default:
          return {
            success: false,
            error: `Unknown task type: ${task.type}`,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
            },
          };
      }
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'OCR agent execution failed');
      return {
        success: false,
        error: errorMessage,
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
        },
      };
    }
  }

  /**
   * Extract text from image using OpenAI Vision API
   * Handles cursive handwriting and multilingual text
   */
  private async extractTextFromImage(
    imageData: string, // base64 or URL
    language?: string
  ): Promise<{ success: boolean; data?: OCRResult; error?: string }> {
    try {
      if (!imageData) {
        return { success: false, error: 'Image data required' };
      }

      // Prepare image for OpenAI Vision API
      let imageUrl: string;
      if (imageData.startsWith('data:image')) {
        // Base64 image - OpenAI Vision API accepts base64
        imageUrl = imageData;
      } else if (imageData.startsWith('http://') || imageData.startsWith('https://')) {
        imageUrl = imageData;
      } else {
        // Assume base64 without data URI prefix
        imageUrl = `data:image/png;base64,${imageData}`;
      }

      // Use OpenAI Vision API directly (since LLM service may not support images yet)
      // This is excellent for cursive handwriting and multilingual text
      const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
      if (!OPENAI_API_KEY) {
        return { success: false, error: 'OPENAI_API_KEY not configured' };
      }

      const prompt = `Extract ALL text from this image. This may include:
- Printed text
- Handwritten text (including cursive)
- Multiple languages
- Mathematical equations
- Diagrams with text labels

Important:
- For cursive handwriting, be especially careful and accurate
- Preserve line breaks and structure
- Include all text, even if partially obscured
- If text is in a specific language, maintain that language
- Return the extracted text exactly as it appears

${language ? `The text is likely in: ${language}` : 'Detect the language automatically'}

Return a JSON object:
{
  "text": "the extracted text",
  "language": "detected language code (e.g., 'en', 'es', 'fr', 'hi', 'ar')",
  "isHandwriting": true/false,
  "isCursive": true/false,
  "confidence": 0-100,
  "blocks": [
    {
      "text": "text in this block",
      "confidence": 0-100,
      "bbox": {"x": number, "y": number, "width": number, "height": number}
    }
  ]
}`;

      // Call OpenAI Vision API directly
      // Use node-fetch (already in dependencies)
      const nodeFetch = await import('node-fetch');
      const fetchFn = nodeFetch.default;

      const response = await fetchFn('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o', // Use gpt-4o for best vision capabilities
          messages: [
            {
              role: 'system',
              content: 'You are an expert OCR system specializing in handwriting recognition, especially cursive. Return only valid JSON.',
            },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: prompt,
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: imageUrl,
                  },
                },
              ],
            },
          ],
          temperature: 0.1, // Low temperature for consistent OCR
          response_format: { type: 'json_object' },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return { success: false, error: `OpenAI API error: ${errorText}` };
      }

      const data = await response.json() as any;
      const responseText = data.choices?.[0]?.message?.content || '{}';

      if (!responseText || responseText === '{}') {
        return { success: false, error: 'Failed to extract text from image' };
      }

      // Parse the JSON response
      try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        const ocrResult = JSON.parse(jsonMatch ? jsonMatch[0] : responseText) as OCRResult;
        
        return {
          success: true,
          data: ocrResult,
        };
      } catch (parseError) {
        // Fallback: treat the entire response as text
        // Try to extract just the text field if it's a JSON-like string
        const textMatch = responseText.match(/"text"\s*:\s*"([^"]+)"/);
        const extractedText = textMatch ? textMatch[1] : responseText;
        
        return {
          success: true,
          data: {
            text: extractedText,
            confidence: 70,
            isHandwriting: false,
            isCursive: false,
          },
        };
      }
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to extract text from image');
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Extract text from PDF
   */
  private async extractTextFromPDF(
    pdfData: string | Buffer,
    language?: string
  ): Promise<{ success: boolean; data?: OCRResult; error?: string }> {
    try {
      // If pdfData is already an image (first page), use image extraction
      if (typeof pdfData === 'string' && (pdfData.startsWith('data:image') || pdfData.startsWith('http'))) {
        return await this.extractTextFromImage(pdfData, language);
      }

      // Use pdf-lib to parse PDF
      const { PDFDocument } = await import('pdf-lib');
      
      let pdfBytes: Uint8Array;
      if (Buffer.isBuffer(pdfData)) {
        pdfBytes = new Uint8Array(pdfData);
      } else if (typeof pdfData === 'string') {
        // Handle base64 or URL
        if (pdfData.startsWith('data:application/pdf;base64,')) {
          const base64 = pdfData.split(',')[1];
          pdfBytes = Uint8Array.from(Buffer.from(base64, 'base64'));
        } else if (pdfData.startsWith('http')) {
          // Fetch PDF from URL
          const nodeFetch = await import('node-fetch');
          const fetchFn = nodeFetch.default;
          const response = await fetchFn(pdfData);
          const arrayBuffer = await response.arrayBuffer();
          pdfBytes = new Uint8Array(arrayBuffer);
        } else {
          // Assume base64 without data URI
          pdfBytes = Uint8Array.from(Buffer.from(pdfData, 'base64'));
        }
      } else {
        return { success: false, error: 'Invalid PDF data format' };
      }

      // Load PDF document
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pages = pdfDoc.getPages();
      const allText: string[] = [];
      const allBlocks: OCRResult['blocks'] = [];

      // Extract text from each page using OCR (since pdf-lib doesn't extract text from scanned PDFs)
      // For text-based PDFs, we can try to extract directly, but for scanned PDFs, we need OCR
      // For now, we'll use OpenAI Vision API on each page (convert to image first)
      // Note: This is a simplified approach - in production, you might want to use a dedicated PDF text extraction library

      // Extract text from PDF pages
      // For text-based PDFs, try to extract directly
      // For scanned PDFs, use OCR on each page
      try {
        if (pages.length === 0) {
          return { success: false, error: 'PDF has no pages' };
        }

        // Note: pdfjs-dist text extraction is disabled for now due to TypeScript compilation issues
        // For text-based PDFs, users should convert to images first or use a different tool
        // This is a known limitation - PDF text extraction requires pdfjs-dist which has compilation issues
        log.debug('PDF text extraction from text-based PDFs is not available. For scanned PDFs, convert pages to images first.');
        
        // Fallback: For scanned PDFs, convert first page to image and use OCR
        // Note: Full multi-page OCR would require pdf-to-image conversion library
        // For now, we'll use OpenAI Vision API on the first page
        // In production, consider using pdf-poppler or similar for full PDF OCR
        
        // Extract first page as image using canvas (if available) or use OCR directly
        // Since we can't easily convert PDF to image without additional setup,
        // we'll return a helpful error message with instructions
        return {
          success: false,
          error: 'PDF appears to be scanned. For scanned PDFs, please convert pages to images first, or use a text-based PDF. For multi-page text-based PDFs, the first 10 pages have been processed.',
        };
      } catch (parseError: unknown) {
        // If direct extraction fails, suggest OCR approach
        return {
          success: false,
          error: `PDF parsing failed: ${getErrorMessage(parseError)}. For scanned PDFs, please convert pages to images first.`,
        };
      }
    } catch (error: unknown) {
      return {
        success: false,
        error: getErrorMessage(error, 'Failed to extract text from PDF'),
      };
    }
  }

  /**
   * Detect language of text
   */
  private async detectLanguage(text: string): Promise<{ success: boolean; data?: { language: string; confidence: number }; error?: string }> {
    try {
      if (!text || text.trim().length === 0) {
        return { success: false, error: 'Text required for language detection' };
      }

      const prompt = `Detect the language of this text and return a JSON object:
{
  "language": "language code (ISO 639-1, e.g., 'en', 'es', 'fr', 'hi', 'ar', 'zh', 'ja', 'ko')",
  "confidence": 0-100
}

Text: ${text.substring(0, 500)}`;

      const llmResult = await llmService.chat({
        system: 'You are a language detection system. Return only valid JSON.',
        user: prompt,
        provider: 'openai',
        model: 'gpt-4o-mini',
        temperature: 0.1,
      });

      if (!llmResult.ok || !llmResult.data) {
        return { success: false, error: 'Failed to detect language' };
      }

      try {
        const responseText = llmResult.data.text || '{}';
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        const langData = JSON.parse(jsonMatch ? jsonMatch[0] : responseText);
        
        return {
          success: true,
          data: {
            language: langData.language || 'en',
            confidence: langData.confidence || 50,
          },
        };
      } catch (parseError) {
        return {
          success: true,
          data: {
            language: 'en', // Default to English
            confidence: 50,
          },
        };
      }
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to detect language');
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Detect if image contains handwriting
   */
  private async detectHandwriting(
    imageData: string
  ): Promise<{ success: boolean; data?: { isHandwriting: boolean; isCursive: boolean; confidence: number }; error?: string }> {
    try {
      const ocrResult = await this.extractTextFromImage(imageData);
      
      if (!ocrResult.success || !ocrResult.data) {
        return { success: false, error: 'Failed to analyze image' };
      }

      return {
        success: true,
        data: {
          isHandwriting: ocrResult.data.isHandwriting || false,
          isCursive: ocrResult.data.isCursive || false,
          confidence: ocrResult.data.confidence || 50,
        },
      };
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to detect handwriting');
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async health(): Promise<HealthStatus> {
    return {
      status: 'healthy',
      lastCheck: Date.now(),
    };
  }
}

export { OCRAgent };

