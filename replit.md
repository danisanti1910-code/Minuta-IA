# Minutas AI - Meeting Minutes Generator

## Overview

Minutas AI is an intelligent meeting minutes generator application. Users can upload meeting transcripts (text or PDF files), which are processed by AI (OpenAI) to extract structured meeting information including date, title, attendees, and summary. The application allows users to organize meetings by project and export the data to Excel format.

The application follows a monorepo structure with a React frontend and Express backend, using PostgreSQL for data persistence and OpenAI for transcript processing.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state and caching
- **UI Components**: Shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Build Tool**: Vite for development and production builds

### Backend Architecture
- **Runtime**: Node.js with Express
- **API Design**: RESTful endpoints under `/api/*` prefix
- **File Handling**: Multer for multipart file uploads (PDF parsing)
- **AI Integration**: OpenAI API for transcript processing via Replit AI Integrations
- **Excel Generation**: ExcelJS for creating downloadable spreadsheets

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Tables**:
  - `users`: User accounts with bcrypt-hashed passwords
  - `sessions`: Session storage for authentication (optional - express-session handles in-memory)
  - `projects`: Meeting categories/folders (user-scoped via userId)
  - `meeting_minutes`: Core meeting data with attendees, summary, transcript (user-scoped via userId)
  - `attachments`: Files, links, and images associated with meetings
  - `conversations` and `messages`: Chat functionality for AI integrations

### Authentication System
- **Password Security**: Bcrypt with 10 rounds for password hashing
- **Session Management**: express-session with HTTP-only cookies
- **Session Duration**: 7 days
- **User Isolation**: All projects and meeting minutes are scoped to the authenticated user via userId
- **Protected Routes**: All API routes (except auth endpoints) require authentication via requireAuth middleware
- **Auth Endpoints**:
  - `POST /api/auth/register` - Create new user account
  - `POST /api/auth/login` - Authenticate user
  - `POST /api/auth/logout` - End user session
  - `GET /api/auth/me` - Get current user info

### Key Design Patterns
- **Shared Types**: TypeScript types and Zod schemas shared between client and server via `@shared/*` path alias
- **DatabaseStorage**: PostgreSQL-backed storage with user-scoped queries
- **Component Organization**: Feature components in `client/src/components/`, UI primitives in `client/src/components/ui/`
- **Auth Context**: React context for managing authentication state across the frontend

## External Dependencies

### AI Services
- **OpenAI API**: Used for processing meeting transcripts and extracting structured data
  - Configured via `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL` environment variables
  - Uses GPT-4o model for transcript processing
  - **Cost Tracking**: Each processed minute stores token usage and cost in USD
    - Pricing: $5/1M input tokens, $15/1M output tokens (GPT-4o rates)
    - Fields stored: aiModel, promptTokens, completionTokens, totalTokens, costUsd
    - Cost displayed in minutes table and included in Excel exports

### Database
- **PostgreSQL**: Primary data store
  - Connection via `DATABASE_URL` environment variable
  - Drizzle Kit for migrations (`npm run db:push`)

### Third-Party Libraries
- **ExcelJS**: Excel file generation for meeting minutes export
- **pdf-parse**: PDF text extraction for uploaded transcript files
- **date-fns**: Date formatting with Spanish locale support

### Replit Integrations
The `server/replit_integrations/` and `client/replit_integrations/` directories contain pre-built modules for:
- Audio/voice chat capabilities (text-to-speech, speech-to-text)
- Image generation
- Chat persistence
- Batch processing utilities for LLM operations