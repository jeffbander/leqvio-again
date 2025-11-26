# LEQVIO Patient Management - Design Guidelines

## Design Approach
**System-Based Healthcare SaaS Design** inspired by modern medical platforms (Epic MyChart, Cerner, Zocdoc). Professional, trust-building interface with premium touches through gradient accents and elevated card systems.

## Typography System
**Primary Font:** Inter (Google Fonts)
- Headings: 600-700 weight, sizes from text-3xl to text-5xl
- Body: 400-500 weight, text-base to text-lg
- Labels/Meta: 500 weight, text-sm, uppercase tracking

**Secondary Font:** SF Pro Display fallback for system feel
- Use for data tables and form inputs for clarity

## Layout & Spacing System
**Tailwind Units:** Consistently use 4, 6, 8, 12, 16, 24 for spacing
- Card padding: p-6 to p-8
- Section spacing: py-12 to py-16
- Grid gaps: gap-6 to gap-8
- Container: max-w-7xl with px-6

## Component Library

### Navigation
**Top Navigation Bar:** Sticky header with gradient backdrop blur, logo left, patient info/notifications/profile right. Include quick-access icons for common actions (New Patient, Upload, Settings).

### Dashboard Cards
**Elevated Card System:** Multi-level shadow hierarchy
- Primary cards: Rounded-2xl, shadow-lg, p-8, white background
- Data cards: Rounded-xl, shadow-md, p-6
- Status cards: Subtle gradient borders (top or left accent)
- Hover: Lift effect with shadow-xl transition

### Patient Forms
**Multi-Step Form Design:** Progress indicator at top, sections in accordion-style expandable cards
- Input fields: Rounded-lg, border-2, focus ring with gradient accent
- Labels: Above inputs, text-sm font-medium
- Required indicators: Gradient asterisks
- Field groups: Grouped in cards with subtle background tints

### Document Upload Zone
**Drag-and-Drop Area:** Dashed gradient border, rounded-2xl, generous padding (p-12)
- Icon: Large upload cloud icon (Heroicons)
- Supporting text: File type requirements, size limits
- Upload list: Card-based preview with thumbnails, file names, status badges

### Data Tables
**Patient Lists:** Clean table design with alternating row backgrounds
- Headers: Sticky, gradient background, uppercase text-xs
- Row actions: Icon buttons appear on hover
- Pagination: Bottom-aligned with page info and navigation

### Status & Badges
**Treatment Status Indicators:** Pill-shaped badges with gradient backgrounds
- Active Treatment: Green gradient
- Pending Review: Amber gradient  
- Completed: Blue gradient
- Use consistently across dashboard, patient cards, tables

### Settings Panels
**Organization Settings:** Tabbed interface with left sidebar navigation
- Setting cards: Grouped by category, toggle switches, input fields
- Save actions: Sticky bottom bar with gradient CTA button

### Modal Overlays
**Patient Details/Edit:** Full-screen on mobile, centered large modal on desktop
- Header with gradient accent bar
- Scrollable content area
- Action buttons in footer (Cancel outlined, Save gradient)

## Images

**Hero Section:** Full-width hero (h-96 on desktop) featuring professional medical imagery - clean, modern clinic environment or abstract medical technology visualization. Overlay: Gradient from dark bottom to transparent top (for text legibility). Place primary CTA button with backdrop-blur-md background over image.

**Dashboard Illustrations:** Small accent illustrations in empty states - use modern medical iconography (stethoscope, clipboard, calendar) in subtle gradient style.

**Patient Profile:** Circular avatar placeholders with gradient background fallback for patients without photos.

## Key Interaction Patterns
- Gradient primary buttons with subtle shadow
- Outlined secondary buttons  
- Icon buttons for table actions
- Toast notifications (top-right) for confirmations
- Loading states: Gradient skeleton screens
- Form validation: Inline error messages below fields with red accent

## Special Healthcare Touches
- HIPAA compliance badge in footer
- Secure connection indicator in header
- Treatment timeline visualization with gradient progress bars
- Appointment calendar with gradient event blocks
- Patient risk indicators with color-coded gradient badges