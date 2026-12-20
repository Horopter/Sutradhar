# Content Enhancement Script

After parsing OpenStax cartridges, use this script to enhance the content using Optimus AI agents.

## What It Does

The enhancement script uses multiple Optimus agents to enrich parsed lessons:

1. **ContentGenerationAgent**:
   - Generates summaries for each lesson
   - Creates flashcards (10 per lesson)
   - Generates practice problems (5 per lesson)
   - Creates comprehensive study notes

2. **AssessmentAgent**:
   - Generates adaptive quizzes (5 questions per lesson)

3. **Retrieval Service**:
   - Indexes all content chunks for FAISS vector search

## Prerequisites

1. **Start Optimus Backend**:
```bash
cd apps/optimus
npm run dev
```

2. **Start Sutradhar** (for AI agents):
```bash
cd apps/sutradhar
npm run dev
```

3. **Ensure content is parsed**:
   - Run the parser first: `npm run parse-cartridge <course-slug>`
   - Lessons should exist in `data_repository/`

## Usage

### Enhance a single course:

```bash
cd scripts
npm run enhance-content <course-slug>
```

### Available courses:

- `python-programming` - Python Programming
- `us-history` - US History
- `physics` - Physics
- `pre-algebra` - Pre-algebra

### Test with limited lessons:

```bash
npm run enhance-content python-programming 3
```

This will only enhance the first 3 lessons (useful for testing).

## Output

The script creates an `.enhancements/` directory for each course:

```
Programming/Python/
├── Lesson_01_Classes.md
├── Lesson_02_Files.md
├── .faiss/                    # FAISS-optimized JSON
│   └── ...
└── .enhancements/             # Generated enhancements
    ├── Lesson_01_Classes.json
    └── Lesson_02_Files.json
```

Each enhancement JSON file contains:
- `summary`: 2-3 sentence lesson summary
- `flashcards`: Array of {front, back} flashcards
- `practiceProblems`: Array of problems with solutions and hints
- `quiz`: Quiz with questions, options, and explanations
- `notes`: Comprehensive study notes in markdown

## Example Enhancement JSON

```json
{
  "lessonId": "Lesson_01_Classes",
  "title": "Classes",
  "courseSlug": "python-programming",
  "generatedAt": "2025-11-13T...",
  "summary": "Classes allow programmers to model real-world entities...",
  "flashcards": [
    {
      "front": "What is a class?",
      "back": "A class defines a type of object with attributes and methods."
    }
  ],
  "practiceProblems": [
    {
      "problem": "Create a class called 'Car' with attributes...",
      "solution": "class Car:\n    def __init__(self)...",
      "hints": ["Think about what attributes a car has..."]
    }
  ],
  "quiz": {
    "questions": [
      {
        "question": "What is the purpose of __init__?",
        "options": ["...", "...", "...", "..."],
        "correctAnswer": 2,
        "explanation": "..."
      }
    ]
  },
  "notes": "# Study Notes\n\n## Key Concepts\n..."
}
```

## Features

- ✅ **AI-Powered**: Uses GPT-4o-mini via Optimus agents
- ✅ **Rate Limited**: 1 second delay between lessons
- ✅ **Comprehensive**: Generates all enhancement types
- ✅ **Indexed**: Automatically indexes content for retrieval
- ✅ **Error Handling**: Continues even if individual enhancements fail

## Next Steps

After enhancement:

1. **Use in App**: The enhancements are stored and can be accessed via Optimus API
2. **Display Flashcards**: Show flashcards in the lesson view
3. **Practice Problems**: Add practice problem section
4. **Quizzes**: Enable quiz-taking functionality
5. **Search**: Content is indexed and searchable via FAISS

## Troubleshooting

**"Cannot connect to Optimus"**
- Ensure Optimus is running: `cd apps/optimus && npm run dev`
- Check `OPTIMUS_URL` environment variable (default: `http://localhost:4001`)

**"Failed to generate [enhancement type]"**
- Check if Sutradhar is running (required for LLM agents)
- Verify OpenAI API key is set in `.env`
- Some enhancements may fail - script continues with others

**"No lessons found"**
- Run the parser first: `npm run parse-cartridge <course-slug>`
- Check that lessons exist in the expected directory

