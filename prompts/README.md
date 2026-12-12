# AI Conversation History Index

This directory preserves the original AI conversations used during the development of the Venue Event Ticket Booking System.

## Purpose

As required by the Incubyte Software Craftsperson Assessment, this directory documents all AI assistance used during development to ensure transparency and traceability of AI contributions.

## Structure

```
prompts/
├── README.md                 # This file
├── chatgpt/                  # ChatGPT conversations
│   ├── milestone-1-requirements.md
│   ├── milestone-2-architecture.md
│   └── ...
├── claude/                   # Claude Code conversations
│   ├── milestone-7-ui-redesign.jsonl
│   ├── milestone-8-production-readiness.jsonl
│   └── ...
├── antigravity/              # Antigravity conversations (if any)
│   └── ...
└── export-instructions.md    # Instructions for exporting conversations
```

## AI Tools Used

### 1. ChatGPT (OpenAI)
- **Used for**: Initial project planning, architecture decisions, requirements analysis, and high-level design discussions
- **Sessions**: Multiple conversations across project milestones
- **Export Status**: Manual export required from chat.openai.com

### 2. Anthropic Claude (Claude Code)
- **Used for**: Implementation, debugging, testing, refactoring, and production readiness tasks
- **Sessions**: 
  - Milestone 7: Premium UI/UX Redesign (see `milestone-7-ui-redesign.jsonl`)
  - Milestone 8: Production Readiness, Performance Optimization & Submission Deliverables (see `milestone-8-production-readiness.jsonl`)
- **Export Status**: Available as JSONL transcript files from Claude Code

### 3. Antigravity
- **Used for**: Not used in this project
- **Sessions**: N/A

## Export Instructions

### ChatGPT
1. Go to https://chat.openai.com
2. Click on your profile → Settings → Data Controls → Export Data
3. Save the export and extract relevant conversations
4. Place in `prompts/chatgpt/` with descriptive filenames

### Claude Code
1. Transcripts are automatically saved to `~/.claude/projects/<project-hash>/`
2. Copy the relevant `.jsonl` files to `prompts/claude/`
3. Rename with descriptive names (e.g., `milestone-7-ui-redesign.jsonl`)

### Antigravity
1. Export from Antigravity dashboard if used
2. Place in `prompts/antigravity/`

## Current Status (Milestone 8)

| AI Tool | Conversations Exported | Location |
|---------|----------------------|----------|
| ChatGPT | Pending manual export | `prompts/chatgpt/` |
| Claude Code | 2 sessions exported | `prompts/claude/` |
| Antigravity | Not used | N/A |

## Notes

- Do not fabricate or create synthetic conversations
- Only include actual conversation exports
- Document any conversations that cannot be recovered
- Update this index as new AI assistance is used