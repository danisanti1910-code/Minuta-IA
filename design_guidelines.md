# Design Guidelines: Meeting Minutes AI Application

## Design Approach
**System-Based Approach** inspired by productivity leaders (Linear, Notion, Asana) - this is a utility-focused tool prioritizing efficiency, clarity, and data organization.

**Core Principles:**
- Clean, scannable information architecture
- Progressive disclosure (reveal complexity as needed)
- Clear visual hierarchy for form elements
- Professional, trustworthy aesthetic for business use

---

## Layout System

**Spacing Units:** Tailwind scale of 2, 4, 6, 8, 12, 16, 24 for consistent rhythm

**Primary Layout:**
- Single-column centered form (max-w-4xl) for focus and reduced cognitive load
- Section-based organization with clear visual separators
- Fixed header with app branding and action buttons (Download Excel, New Meeting)
- Main content area with generous padding (px-6 lg:px-8, py-8 lg:py-12)

**Responsive Strategy:**
- Desktop: Two-column grid for related fields (Date + Project)
- Mobile: Full-width stacked layout

---

## Typography

**Font Families:** 
- Primary: Inter (via Google Fonts) - headings and UI
- Secondary: System UI fallback for data/form content

**Hierarchy:**
- Page title: text-3xl font-semibold
- Section headers: text-xl font-semibold, mb-6
- Field labels: text-sm font-medium, mb-2
- Help text: text-sm opacity-70
- Input text: text-base

---

## Component Library

### 1. Header Section
- App logo/name (left)
- Primary actions: "Download Excel" button (prominent), "New Meeting" button
- Subtle border-bottom separator

### 2. Upload Zone (First Section)
- Large drag-and-drop area (h-48 on desktop, h-32 mobile)
- Icon (upload cloud)
- Primary text: "Upload meeting transcript"
- Secondary text: "PDF, TXT, or plain text - AI will generate your minutes"
- Supported formats badge
- Alternative: "Browse files" button
- Loading state with progress indicator during AI processing

### 3. Form Sections (Generated After Upload)

**Meeting Date:**
- Calendar picker with icon prefix
- Date format: "MMM DD, YYYY"
- Opens modal calendar overlay

**Meeting Title:**
- Large text input (h-12)
- Auto-generated with edit icon
- Placeholder shows AI-generated suggestion

**Associated Project:**
- Searchable dropdown (combobox pattern)
- "+ Add new project" option at bottom
- Project chips/tags for visual scanning

**Attendees:**
- Tag input field (add via comma or Enter)
- Each attendee as removable chip with avatar placeholder
- Auto-suggest if project has saved team members

**Meeting Summary:**
- Expandable textarea (min-h-40, grows with content)
- Character count indicator
- "AI generated - click to edit" initial state
- Rich text formatting toolbar (bold, italic, lists)

**Attachments Section:**
- Grid layout (grid-cols-2 lg:grid-cols-3)
- File cards showing: icon, filename, size, remove button
- "Add files" button (max 10, show counter "3/10")
- Support for links (converts to link cards with favicon)

### 4. Data Preview Panel
- Collapsible section: "Preview Excel Format"
- Table preview showing how data will be structured
- Column headers clearly labeled
- Shows tag organization for dropdowns

### 5. Action Footer
- Sticky bottom bar on scroll
- Primary: "Generate & Download Excel" (full-width on mobile)
- Secondary: "Save Draft" button
- Success toast notification after download

---

## Form Validation & States

**Input States:**
- Default: subtle border
- Focus: border highlight with shadow
- Error: red accent with message below
- Success: green checkmark icon
- Disabled: reduced opacity

**Loading States:**
- Skeleton loaders during AI processing
- Shimmer effect on generating sections
- Spinner with "AI is analyzing your meeting..." text

---

## Visual Treatment

**Cards & Containers:**
- Form sections in subtle cards with border and slight shadow
- Rounded corners (rounded-lg for cards, rounded-md for inputs)
- Consistent padding (p-6 for cards)

**Borders & Dividers:**
- Subtle section separators between form groups
- 1px borders throughout for definition

**Elevation:**
- Flat hierarchy with subtle shadows for interactive elements
- Dropdown menus with stronger shadow for depth

---

## Animations

**Minimal, purposeful only:**
- Smooth transitions on dropdown opening (200ms)
- File upload progress animation
- Success state confirmation (checkmark animation)
- NO decorative animations

---

## Images

**No hero image required** - this is a tool-focused application

**Icon Usage:**
- Heroicons (via CDN) throughout
- File type icons for attachments (document, image, link)
- Calendar icon for date picker
- Upload cloud icon for drag-drop zone
- Checkmark for success states

---

## Accessibility

- All form inputs with proper labels and aria-attributes
- Keyboard navigation for all interactive elements
- Focus indicators clearly visible
- Error messages associated with inputs
- Screen reader announcements for AI processing states