# OpenStax Cartridge Parser

This script parses IMS Common Cartridge (.imscc) and ZIP files from OpenStax, extracts content, converts it to markdown format, and indexes it using the retrieval service.

## Supported Cartridges

The parser recognizes and processes the following OpenStax cartridges:

1. **Python Programming** - `openstax-introduction-to-python-programming-export.imscc`
2. **US History** - `openstax-us-history-export_Ho0UKwW.imscc`
3. **Physics** - `Canvas_Physics.zip`
4. **Pre-algebra** - `Prealgebra_2e_Cartridge.zip`

## Features

- ✅ Extracts IMS Common Cartridge files (.imscc and .zip)
- ✅ Parses XML manifest and module metadata
- ✅ Fetches content from OpenStax URLs (with rate limiting)
- ✅ **FAISS-Optimized Format**: Extracts plain text for vector embeddings
- ✅ **Multi-Format Support**: Handles HTML, XML, Markdown, Text (extensible to PDF, PPTX, DOCX)
- ✅ **Smart Chunking**: Splits long documents into optimal chunks (1000 chars, 200 overlap)
- ✅ **Dual Storage**: Saves both JSON (for FAISS) and Markdown (for display)
- ✅ Indexes content using Sutradhar retrieval service (Hyperspell/FAISS)

## Usage

### Prerequisites

1. Install dependencies:
```bash
cd scripts
npm install
```

2. Ensure the cartridge files are in `data_repository/` directory:
   - `openstax-introduction-to-python-programming-export.imscc`
   - `openstax-us-history-export_Ho0UKwW.imscc`
   - `Canvas_Physics.zip`
   - `Prealgebra_2e_Cartridge.zip`

3. (Optional) Start Sutradhar orchestrator for indexing:
```bash
cd apps/sutradhar
npm run dev
```

### Run the Parser

```bash
cd scripts
npm run parse-cartridges
# or
ts-node parse-openstax-cartridges.ts
```

### Output Structure

The parser creates a **dual-format structure** optimized for both FAISS indexing and human-readable display:

```
data_repository/
├── Programming/
│   └── Python/
│       ├── Lesson_01_Introduction.md          # Markdown for display
│       ├── Lesson_02_Expressions.md
│       └── .faiss/                            # FAISS-optimized JSON
│           ├── Lesson_01_Introduction.json     # Plain text chunks + metadata
│           ├── Lesson_02_Expressions.json
│           └── ...
├── History/
│   └── US-History/
│       ├── Lesson_01_Introduction.md
│       └── .faiss/
│           └── ...
└── ...
```

**JSON Format (for FAISS):**
- Plain text chunks (no markdown syntax)
- Optimal chunk size (1000 chars, 200 overlap)
- Rich metadata for filtering
- Ready for vector embeddings

**Markdown Format (for display):**
- Human-readable formatted content
- Preserves structure and formatting
- Used by CourseAgent for lesson display

## How It Works

1. **Extraction**: Unzips the cartridge files to a temporary directory
2. **Manifest Parsing**: Reads IMS manifest and module metadata to understand structure
3. **Content Extraction**: 
   - Parses XML files containing web links to OpenStax content
   - Fetches HTML content from OpenStax URLs (with 1-second rate limiting)
   - Extracts main content from HTML pages
4. **Text Processing** (FAISS-Optimized):
   - **Plain Text Extraction**: Removes all HTML/XML tags, entities, formatting
   - **Smart Chunking**: Splits into 1000-char chunks with 200-char overlap
   - **Sentence Preservation**: Tries to break at sentence boundaries
5. **Dual Format Storage**:
   - **JSON**: Plain text chunks + metadata (for FAISS vector search)
   - **Markdown**: Formatted content (for human-readable display)
6. **Indexing**: Sends plain text chunks to Sutradhar retrieval service for FAISS indexing

## FAISS-Optimized Format

The parser uses a format specifically designed for FAISS/vector search:

**Key Features:**
- **Plain Text Only**: No markdown syntax, HTML tags, or special characters
- **Optimal Chunking**: 1000 characters per chunk (optimal for embeddings)
- **Overlap**: 200 characters overlap between chunks (preserves context)
- **Metadata**: Rich metadata for filtering (course, lesson, format, etc.)
- **Multi-Format Support**: Can extract from HTML, XML, Markdown, Text, PDF, PPTX, DOCX

**Why This Format?**
- FAISS embeddings work best with clean plain text
- Chunking improves search accuracy and reduces token costs
- Metadata enables filtering (e.g., "only Python lessons")
- Dual format allows both search (JSON) and display (Markdown)

## Rate Limiting

The parser includes rate limiting (1 second between fetches) to be respectful to OpenStax servers. For large cartridges, this may take some time.

## Error Handling

- If a URL fetch fails, the parser creates a placeholder lesson with a link to the OpenStax page
- If indexing fails (Sutradhar not running), content is still saved to files
- The parser continues processing even if individual items fail

## Notes

- The parser fetches content from OpenStax URLs, so an internet connection is required
- Content extraction uses regex patterns to find main content; may need adjustment for different page structures
- Indexing requires Sutradhar orchestrator to be running (optional but recommended)

## Troubleshooting

**"Cartridge file not found"**
- Ensure cartridge files are in `data_repository/` directory
- Check file names match exactly (case-sensitive)

**"Failed to fetch OpenStax content"**
- Check internet connection
- OpenStax servers may be temporarily unavailable
- Content will still be saved with placeholder links

**"Failed to index via Sutradhar"**
- Start Sutradhar orchestrator: `cd apps/sutradhar && npm run dev`
- Check `SUTRADHAR_URL` environment variable
- Indexing is optional - content is still saved to files

