# Providerloop Chains — Product Requirements Document (PRD)

**Version:** 1.0  
**Last Updated:** February 18, 2026  
**Product:** LEQVIO Patient Management & Prior Authorization Platform  
**Platform:** Web Application (React + Express.js + PostgreSQL)

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [User Authentication & Session Management](#2-user-authentication--session-management)
3. [Multi-Organization Architecture](#3-multi-organization-architecture)
4. [Organization Administration](#4-organization-administration)
5. [Provider & Practice Location Management](#5-provider--practice-location-management)
6. [Patient Management (Create, Edit, List, Filter)](#6-patient-management)
7. [E-Signature / Enrollment Form](#7-e-signature--enrollment-form)
8. [Insurance Data Extraction & OCR](#8-insurance-data-extraction--ocr)
9. [Authorization Status Management](#9-authorization-status-management)
10. [Scheduling Status Management](#10-scheduling-status-management)
11. [AIGENTS AI Analysis (Prior Auth & Letter of Medical Necessity)](#11-aigents-ai-analysis)
12. [Denial AI & Appeal Letters](#12-denial-ai--appeal-letters)
13. [Document Management](#13-document-management)
14. [Notes System](#14-notes-system)
15. [Appointments Tracking](#15-appointments-tracking)
16. [PDF Generation](#16-pdf-generation)
17. [Public Intake Forms](#17-public-intake-forms)
18. [Email Notifications](#18-email-notifications)
19. [Data Export & Integrations](#19-data-export--integrations)

---

## 1. Product Overview

### Purpose
Providerloop Chains is a patient management platform designed for cardiovascular care teams prescribing LEQVIO (inclisiran). It streamlines patient enrollment, insurance verification, prior authorization, and clinical documentation—replacing manual, fragmented workflows with intelligent automation.

### Core Value Proposition
- **Automated Prior Authorization Research**: AI-powered analysis of patient insurance data to determine PA requirements and generate Letters of Medical Necessity
- **Denial Appeal Generation**: When authorization is denied, AI generates formal appeal letters using patient clinical data
- **Insurance Data Extraction**: OCR-powered extraction from Epic screenshots, insurance cards, PDFs, and copy-paste text
- **End-to-End Patient Tracking**: From enrollment through authorization, scheduling, and treatment with automatic status updates
- **Multi-Organization Support**: Multiple practices can use the same platform with isolated patient databases

### Target Users
- Prior Authorization Coordinators
- Office Managers / Medical Assistants
- Practice Administrators (organization setup, user management)
- Prescribing Physicians (e-signature on enrollment forms)

### Technology Stack
- **Frontend**: React, TypeScript, Tailwind CSS, TanStack React Query, Wouter (routing), shadcn/ui
- **Backend**: Express.js, PostgreSQL with Drizzle ORM
- **AI/OCR**: OpenAI Vision API (GPT-4o) for image/text extraction, OpenAI Whisper for audio transcription
- **Automation**: AIGENTS platform for chain execution (Prior Auth research, Letter of Medical Necessity, Denial Appeal)
- **Email**: SendGrid (from: response@providerloop.com)
- **PDF**: PDFKit for LEQVIO enrollment form generation

---

## 2. User Authentication & Session Management

### Registration
- **Endpoint**: `POST /api/auth/register`
- Registration creates both a user account AND an organization in one step
- **Required fields**: `organizationName`, `email`, `name`, `password` (min 6 chars), optional `organizationDescription`
- Flow:
  1. Check if email already exists → error if duplicate
  2. Create the organization
  3. Hash password with bcrypt (10 salt rounds)
  4. Create user with `currentOrganizationId` set to the new org
  5. Create organization membership with role `'owner'`
  6. Create session (`req.session.userId = user.id`)
  7. Update `lastLoginAt`
  8. Return flat user object with `id`, `email`, `name`, `organizationId`, `role`, `createdAt`, `lastLoginAt`

### Login
- **Endpoint**: `POST /api/auth/login`
- Email + password authentication
- On successful login:
  1. Session is created (`req.session.userId = user.id`)
  2. `lastLoginAt` timestamp is updated via `storage.updateUserLastLogin()`
  3. If user has a `tempPassword` (newly invited user), it is cleared: `storage.updateUser(user.id, { tempPassword: null })`
  4. User's current organization role is fetched
  5. Returns flat user object: `id`, `email`, `name`, `organizationId`, `role`, `createdAt`, `lastLoginAt`
- Session duration: 24 hours (cookie `maxAge`)
- Failed login returns generic "Invalid credentials" (no user enumeration)
- Cookie is cleared on logout (`connect.sid`)

### Session Configuration
- **Development**: `secure: false`, `sameSite: 'lax'`
- **Production**: `secure: true`, `sameSite: 'none'`, `trust proxy: 1` (required behind Replit proxy)
- Session secret from `SESSION_SECRET` environment variable (fallback for dev)

### Profile Management
- **View profile**: `GET /api/auth/profile`
- **Update profile**: `PUT /api/auth/profile` (name, email)
- **Change password**: `POST /api/auth/change-password` (requires current password)
- **Delete account**: `DELETE /api/auth/delete-account`

### Logout
- **Endpoint**: `POST /api/auth/logout`
- Destroys the session

### Route Protection
- `requireAuth` middleware checks `req.session.userId`
- Returns 401 if not authenticated
- Applied to all patient, organization, and management endpoints (except public intake)

---

## 3. Multi-Organization Architecture

### Data Model
```
organizations
├── id (serial PK)
├── name (text, required)
├── description (text, optional)
├── slug (text, unique, optional) — URL-safe identifier for public intake forms
├── notificationEmail (text, optional) — where to send new patient alerts
├── createdAt, updatedAt (timestamps)

organization_memberships
├── id (serial PK)
├── userId (FK → users.id)
├── organizationId (FK → organizations.id)
├── role (text: 'owner' | 'admin' | 'user')
├── isActive (boolean, default true) — soft delete for memberships
├── createdAt (timestamp)

users.currentOrganizationId (FK → organizations.id) — tracks which org user is viewing
```

### Organization Isolation
- All patient queries are scoped to the user's `currentOrganizationId`
- Patients, providers, and practice locations are linked to an organization
- Users can only see data for their currently selected organization

### Organization Switching
- **Endpoint**: `GET /api/user/organizations` — returns all organizations the user belongs to + current org
- **Endpoint**: `POST /api/user/switch-organization` — changes `currentOrganizationId`
- Validates that user is a member of the target organization
- UI: Organization switcher dropdown in the dashboard header

### Creating Organizations
- **Endpoint**: `POST /api/organization/create`
- Any authenticated user can create a new organization
- Creator is automatically added as 'owner'
- User is switched to the new organization immediately

---

## 4. Organization Administration

### Viewing Organization
- **Endpoint**: `GET /api/organization` — returns current organization details + user's role
- **Endpoint**: `PUT /api/organization` — update organization name, description, slug, notificationEmail

### Member Management
- **Endpoint**: `GET /api/organization/members` — lists all members of current organization
- **Endpoint**: `POST /api/organization/invite` — invite a new user
  - Only owners and admins can invite (role = 'user' is blocked)
  - If email already exists in system:
    - Check if already a member → error
    - Otherwise, add existing user to organization via membership
  - If email doesn't exist:
    - Create new user account with auto-generated temporary password
    - Temp password is stored in `users.tempPassword` for admin to share
    - Temp password is displayed in the admin UI until user's first login
    - New user is added with role 'user'
- **Endpoint**: `DELETE /api/organization/members/:userId` — remove a member
  - Only owners and admins can remove
  - Cannot remove the organization owner

### Role Hierarchy
| Role | Invite Users | Remove Users | Manage Org Settings | Manage Providers/Locations | Access Patients |
|------|:---:|:---:|:---:|:---:|:---:|
| Owner | Yes | Yes | Yes | Yes | Yes |
| Admin | Yes | Yes | Yes | Yes | Yes |
| User | No | No | No | Yes | Yes |

**Note**: All organization members (including 'user' role) can add, edit, and delete providers and practice locations. This was intentionally changed from owner-only to all-member access.

---

## 5. Provider & Practice Location Management

### Providers (Ordering MDs)
**Data Model:**
```
providers
├── id (serial PK)
├── organizationId (FK → organizations.id)
├── name (text, required) — physician's full name
├── npi (text, required) — exactly 10 digits (National Provider Identifier)
├── taxId (text, required) — exactly 9 digits
├── createdAt, updatedAt (timestamps)
```

**Endpoints:**
- `GET /api/providers` — list all providers for current organization
- `POST /api/providers` — create provider (validates NPI = 10 digits, Tax ID = 9 digits)
- `PUT /api/providers/:id` — update provider
- `DELETE /api/providers/:id` — delete provider

### Practice Locations
**Data Model:**
```
practice_locations
├── id (serial PK)
├── organizationId (FK → organizations.id)
├── practiceName (text, required)
├── street (text, required)
├── suite (text, optional)
├── city (text, required)
├── state (text, required)
├── zipCode (text, required)
├── createdAt, updatedAt (timestamps)
```

**Endpoints:**
- `GET /api/practice-locations` — list all for current organization
- `POST /api/practice-locations` — create location
- `PUT /api/practice-locations/:id` — update location
- `DELETE /api/practice-locations/:id` — delete location

### Usage
- When creating a patient (e-signature form), the user selects a Provider and Practice Location from dropdowns
- Selected provider's NPI and Tax ID are included on the generated LEQVIO enrollment PDF
- Selected practice location's full address is included on the PDF

---

## 6. Patient Management

### Patient Data Model
```
patients
├── id (serial PK)
├── userId (FK → users.id) — who created the patient
├── organizationId (FK → organizations.id)
├── providerId (FK → providers.id, optional) — linked ordering MD
├── practiceLocationId (FK → practice_locations.id, optional)
├── firstName, lastName (text, required)
├── dateOfBirth (text, required) — stored as text string
├── orderingMD (text, required) — text name (backward compatibility)
├── diagnosis (text, required)
├── status (text, default "Pending Auth")
│
├── Primary Insurance:
│   ├── primaryInsurance (text) — company name
│   ├── primaryPlan (text)
│   ├── primaryInsuranceNumber (text) — member ID
│   ├── primaryGroupId (text)
│   └── primaryInsuranceLastVerified (timestamp)
│
├── Secondary Insurance:
│   ├── secondaryInsurance, secondaryPlan
│   ├── secondaryInsuranceNumber, secondaryGroupId
│   └── secondaryInsuranceLastVerified (timestamp)
│
├── Contact Info:
│   ├── phone, email, secondaryEmail, address
│   ├── mrn (text) — Medical Record Number
│   └── campus (text, default "Mount Sinai West")
│
├── Authorization:
│   ├── authNumber, refNumber
│   ├── startDate, endDate (text, MM/DD/YYYY format)
│   ├── authStatus (text, default "Pending Review")
│   └── scheduleStatus (text, default "Pending Auth")
│
├── Treatment:
│   ├── doseNumber (integer, default 1)
│   ├── lastVoicemailAt (timestamp)
│   └── denialAppealLetter (text) — generated by Denial AI
│
├── LEQVIO Copay Program (if opted in):
│   ├── leqvioCopayProgram (boolean, default false)
│   ├── leqvioPatientId, leqvioEnrollmentDate
│   ├── leqvioCopayIdNumber, leqvioGroupNumber
│   └── leqvioBin, leqvioPcn
│
├── notes (text, default "")
├── createdAt, updatedAt (timestamps)
```

### Patient List
- **Endpoint**: `GET /api/patients` — returns all patients for user's current organization
- **UI**: Full-width table with percentage-based column sizing (no horizontal scrolling)
- **Columns**: Name, DOB, Status, Auth Status, Schedule Status, Insurance, Campus, MRN, Notes (preview), Actions
- **Filtering**:
  - By patient status (dropdown)
  - By campus (separate dropdown: Mount Sinai West/East/Morningside)
  - Search by name
- **MRN**: Click-to-copy button on MRN field
- **Notes Preview**: Shows only user notes content (hides the `=== USER NOTES ===` header)

### Create Patient
- **Endpoint**: `POST /api/patients`
- Created via the e-signature enrollment form (see Section 7) or public intake form (see Section 17)
- Default status: "Pending Auth"
- Patient is linked to the authenticated user's ID and current organization

### Update Patient
- **Endpoint**: `PATCH /api/patients/:id`
- All fields are updatable
- Automatic behaviors triggered on update:
  - Voicemail logging → appends to notes (see Section 14)
  - Insurance/auth field changes → logged to notes with old/new values
  - Auth data field changes (without manual authStatus change) → triggers `checkAuthorizationStatus()`
  - Manual authStatus change → respected, no automatic override
- Timestamp fields (ISO strings) are automatically converted to Date objects

### Delete Patient
- **Endpoint**: `DELETE /api/patients/:id`
- Requires authentication

### Patient Detail View
- **Route**: `/patient/:id`
- Tabbed interface with sections for:
  - Patient Information (demographics, contact, campus)
  - Insurance Information (primary/secondary, LEQVIO copay program)
  - Authorization & Scheduling (auth fields, status dropdowns, appointment management)
  - Documents (uploaded files, OCR extraction)
  - AI Analysis (AIGENTS results, Letter of Medical Necessity)
  - Denial AI (when auth status = "Denied")
  - Notes (organized by section)

---

## 7. E-Signature / Enrollment Form

### Form Route
- **Frontend**: `/patient/new`

### Form Fields
- Patient demographics: First Name, Last Name, Date of Birth, Phone, Email, Secondary Email, Address, MRN
- Clinical: Diagnosis, Ordering MD (dropdown from organization's providers)
- Practice Location (dropdown from organization's practice locations)
- Campus (dropdown: Mount Sinai West, Mount Sinai East, Mount Sinai Morningside)
- Insurance: Primary insurance details, Secondary insurance details
- LEQVIO Copay Program: opt-in checkbox, associated fields
- Patient Signature (canvas-based e-signature capture)
- Recipient Email (where to send the completed PDF)

### On Form Submission
1. Patient record is created in the database
2. Provider e-signature is auto-generated as text: `"E-signed: {Doctor Name}"`
3. LEQVIO enrollment PDF is generated (see Section 16)
4. PDF is saved as a patient document (type: `enrollment_form`)
5. Email with PDF attachment is sent to the recipient email via SendGrid

### Post-Submission Success Screen
After completing the form, users see a success screen with 4 document upload options:
1. **Copy and Paste Insurance** — Epic text extraction (paste insurance text from Epic)
2. **Upload Insurance Screenshot** — image upload with OCR
3. **Upload PDF Document** — PDF upload with OCR extraction (up to 25MB)
4. **Clinical Notes and Labs** — text entry for clinical information

Layout: 4-column grid (responsive: 1 col mobile, 2 col tablet, 4 col desktop)

---

## 8. Insurance Data Extraction & OCR

### Epic Insurance Text Extraction
- **Endpoint**: `POST /api/extract-epic-insurance-text`
- **Input**: Plain text copied from Epic insurance screens + optional patientId
- **Processing**: OpenAI GPT-4o extracts structured insurance data from pasted text
- **Auto-mapping**: Extracted data automatically maps to patient fields:
  - Primary insurance → `primaryInsurance`
  - Primary member ID → `primaryInsuranceNumber`
  - Primary group number → `primaryGroupId`
  - Secondary insurance → `secondaryInsurance`
  - Secondary member ID → `secondaryInsuranceNumber`
  - Secondary group number → `secondaryGroupId`
  - LEQVIO copay program fields if found
- **Document storage**: Original text is saved as a document (type: `epic_insurance_text`)
- **Notes logging**: Changes are automatically logged in patient notes under "INSURANCE & AUTH UPDATES" section
- **Verification timestamps**: `primaryInsuranceLastVerified` / `secondaryInsuranceLastVerified` updated

### Insurance Screenshot Upload
- **Endpoint**: `POST /api/patients/:id/documents` (with documentType `insurance_screenshot` or `epic_insurance_screenshot`)
- **Processing**: OpenAI Vision analyzes the uploaded image
- **Extraction**: Identifies payer, plan, subscriber ID, group number, subscriber address
- Handles both Epic screenshot format and insurance card format

### Insurance Card Upload
- **Endpoint**: `POST /api/extract-insurance-card`
- Specialized extraction for physical insurance card images
- Extracts: insurer name, plan, group number, member ID, pharmacy BIN/PCN

### PDF Document Upload
- **Endpoint**: `POST /api/patients/:id/documents` (with documentType `pdf_document`)
- **Processing**: `extractPatientInfoFromPDF()` uses multi-step extraction:
  - Primary extraction via Mistral AI (with enhanced prompts filtering out PDF metadata)
  - Fallback extraction via OpenAI if Mistral returns censored/placeholder data
- Extracts patient demographics: name, DOB, address, phone, email, MRN, provider
- Supports LEQVIO forms, medical records, and other PDF documents up to 25MB

### Field Mapping Logic (Corrected)
When mapping extracted insurance data to patient fields:
- `subscriber` → Patient ID (`leqvioPatientId`)
- `effective_from` → Enrollment Date (`leqvioEnrollmentDate`)
- `subscriber_id` → Copay ID Number (`leqvioCopayIdNumber`)
- `coverage_status` → Group Number (`leqvioGroupNumber`)

This mapping is consistent across all extraction methods (Epic screenshots, insurance cards, text extraction).

### Drag-and-Drop & Clipboard Support
- All file upload areas support drag-and-drop via `DragDropFileUpload` component
- Clipboard paste support (Ctrl+V) for images
- Visual hints for drag state and automatic paste detection

---

## 9. Authorization Status Management

### Auth Status Values
| Status | Type | Description |
|--------|------|-------------|
| Pending Review | Automatic | Default for new patients; system manages this |
| APT SCHEDULED W/O AUTH | Automatic | Appointments exist but no authorization info provided |
| Needs Renewal | Automatic | Auth end date is within 1 week or has passed |
| Approved | Manual/Auto | Authorization confirmed valid; set when issues resolve |
| Denied | Manual | Authorization was denied by insurance |
| No PA Required | Manual | Prior authorization not needed for this patient |

### Automatic Status Rules (`checkAuthorizationStatus()`)
The system only auto-updates statuses that are in the "automatic" set: `["APT SCHEDULED W/O AUTH", "Needs Renewal", "Pending Review"]`. Manually set statuses (Approved, Denied, No PA Required) are never overridden.

**Rule 1 — No auth dates, has appointments:**
- If patient has no `startDate`/`endDate` but has appointments → set to `"APT SCHEDULED W/O AUTH"`

**Rule 2 — Auth expiring within 1 week:**
- If `endDate` is within 7 days from now → set to `"Needs Renewal"`

**Rule 3 — Auth already expired:**
- If `endDate` is in the past → set to `"Needs Renewal"`

**Rule 4 — Appointment outside auth range:**
- If any appointment date falls before `startDate` or after `endDate` → set to `"APT SCHEDULED W/O AUTH"`

**Rule 5 — All appointments within valid auth:**
- If previously in `"APT SCHEDULED W/O AUTH"` or `"Needs Renewal"` and now everything is valid → set to `"Approved"` and also set `scheduleStatus` to `"Needs Scheduling"`

### When Automatic Checks Run
- When auth data fields (`authNumber`, `refNumber`, `startDate`, `endDate`) are updated BUT `authStatus` is NOT manually changed in the same update
- After creating/updating appointments
- Batch check: `POST /api/patients/check-schedule-status` checks all patients

### Manual Override Protection
- If a user explicitly sets `authStatus` (e.g., "Approved", "Denied"), the system respects that choice
- The system only checks when auth data changes without an accompanying manual status change
- Logging: `"Patient {id}: Manual auth status change to '{status}' - skipping automatic status calculation"`

---

## 10. Scheduling Status Management

### Schedule Status Values
| Status | Description |
|--------|-------------|
| Pending Auth | Waiting for authorization before scheduling |
| Scheduled | Patient has an upcoming appointment |
| Needs Scheduling | Patient has valid auth but no appointment scheduled |
| Needs Rescheduling | Last appointment was Cancelled or No Show |
| Needs Scheduling–High Priority | Last appointment was 3+ months ago, no upcoming appointment |

### Automatic Schedule Status Rules (`checkScheduleStatus()`)

**Rule 1 — Last appointment cancelled or no-show:**
- If the most recent past appointment has status `"Cancelled"` or `"No Show"` → set `scheduleStatus` to `"Needs Rescheduling"`

**Rule 2 — Overdue for appointment:**
- If the most recent past appointment was 3+ months ago AND there are no future appointments → set to `"Needs Scheduling–High Priority"` (displayed with red styling in UI)

**Rule 3 — Authorization denied:**
- When `authStatus` is set to `"Denied"`, `scheduleStatus` automatically changes to `"Pending Auth"`

**Rule 4 — Valid authorization established:**
- When `authStatus` resolves to `"Approved"` (via automatic check), `scheduleStatus` is set to `"Needs Scheduling"`

### When Schedule Checks Run
- After creating/updating/deleting appointments
- After authorization status changes
- Batch check endpoint: `POST /api/patients/check-schedule-status`

---

## 11. AIGENTS AI Analysis (Prior Auth & Letter of Medical Necessity)

### Triggering AI Analysis
- **Endpoint**: `POST /api/patients/:id/process`
- **UI**: "Run AI Analysis" button in patient detail view
- Requires patient to have documents uploaded (insurance and/or clinical)

### AIGENTS Payload
The system sends patient data to the AIGENTS platform via:
- **API**: `https://start-chain-run-943506065004.us-central1.run.app`
- **Chain**: `LEQVIO_app`
- **Email**: `jeffrey.Bander@providerloop.com`

**Starting Variables sent to AIGENTS:**
- `Patient_ID`, `Patient_FirstName`, `Patient_LastName`, `Patient_DOB`
- `Patient_Email`, `Patient_Cell_Phone`, `Patient_Address`
- `Ordering_MD`, `Patient_Diagnosis`
- `Patient_Primary_Insurance`, `Patient_Primary_Plan`, `Patient_Primary_Insurance_Number`, `Patient_Primary_Group_ID`
- `Patient_Secondary_Insurance`, `Patient_Secondary_Plan`, `Patient_Secondary_Insurance_Number`, `Patient_Secondary_Group_ID`
- `Patient_Clinical_Info` — combined text of all clinical and insurance documents with their extracted data

### Chain Run Tracking
- AIGENTS returns a `run_id` (Chain Run ID) in the response
- System supports both AIGENTS 2.0 batch format (`batchResults[0].runs[0].run_id`) and legacy format
- An `automation_log` is created with:
  - `chainName`: "leqvio_app"
  - `uniqueId`: the chain run ID (for webhook matching)
  - `patientId`: links log to patient
  - `status`: "triggered"

### Webhook Response Processing
- **Endpoint**: `POST /webhook/agents`
- When AIGENTS completes processing, it calls back with results
- The webhook matches the response to the automation log via `chainRunId`
- Extracts agent response from multiple possible field names:
  - `agentResponse`, `summ`, `summary`, `response`, `content`, `result`, `output`
  - `Pre_Pre_Chart_V2`, `Denial_Appeal_Letter`, `letter_of_medical_necessity`, etc.
- If no named field found, collects all non-empty string fields > 10 chars as potential responses
- Updates the automation log with `webhookPayload` and `agentResponse`

### Displaying AI Analysis Results
- In patient detail view, the system finds the most relevant automation log:
  - Prioritizes logs that have `webhookPayload` (completed analysis) over pending/incomplete logs
  - This prevents showing "waiting for results" when a completed analysis exists
- Typically shows:
  - Prior Authorization research results
  - Letter of Medical Necessity (expandable text)

---

## 12. Denial AI & Appeal Letters

### When Denial AI Appears
- The Denial AI section appears in patient detail view only when `authStatus` is `"Denied"`

### Triggering Denial AI
- **Endpoint**: `POST /api/patients/:id/denial-ai`
- **UI**: Step-by-step workflow:
  1. Upload rejection letter (image or text paste)
  2. Click "Generate Appeal Letter" button

### Input Data
- **Rejection letter text**: User can upload image or paste text of the denial/rejection letter
- If rejection letter image is uploaded, it's saved as a document (type: `rejection_letter`)
- The rejection letter text is sent as `Rejection_Letter_Text` starting variable

### AIGENTS Denial_AI Chain
- **Chain**: `Denial_AI`
- Same API endpoint as LEQVIO_app chain
- Sends comprehensive patient data including:
  - All demographics, insurance, clinical info
  - Authorization details (auth number, ref number, dates)
  - Combined clinical and insurance document text
  - The rejection letter text

### Webhook Processing for Denial AI
- When webhook arrives, system checks if `chainName === 'Denial_AI'`
- Looks for `Denial_Appeal_Letter` in multiple payload locations:
  - `payload.output_variables.Denial_Appeal_Letter`
  - `payload.outputs.Denial_Appeal_Letter`
  - `payload.Denial_Appeal_Letter`
  - `payload.variables.Denial_Appeal_Letter`
  - Falls back to parsed `agentResponse` if structured
- If found:
  - Updates `patients.denialAppealLetter` field
  - Saves as patient document (type: `appeal_letter`)

### Display
- Appeal letter displayed in patient detail view with expandable text
- Red styling to distinguish from standard analysis
- Letter appears immediately without page refresh (via webhook update)

---

## 13. Document Management

### Document Types
| Type | Description | Source |
|------|-------------|--------|
| `enrollment_form` | Generated LEQVIO enrollment PDF | Auto-saved on patient creation |
| `insurance_screenshot` | Uploaded insurance card/screenshot | User upload |
| `epic_insurance_screenshot` | Epic system insurance screenshot | User upload |
| `epic_insurance_text` | Copied text from Epic insurance screen | Text paste |
| `clinical_note` | Clinical notes and lab results | Text entry |
| `pdf_document` | Uploaded PDF (LEQVIO forms, medical records) | User upload |
| `epic_screenshot` | Epic clinical screenshot | User upload |
| `leqvio_form` | LEQVIO-specific form | User upload |
| `rejection_letter` | Denial/rejection letter from insurance | Upload for Denial AI |
| `appeal_letter` | Generated appeal letter from Denial AI | Auto-saved from webhook |

### Data Model
```
patient_documents
├── id (serial PK)
├── patientId (FK → patients.id)
├── documentType (text, required)
├── fileName (text, optional)
├── fileUrl (text, optional)
├── fileContent (text, optional) — Base64 encoded file content
├── fileSize (integer, optional) — bytes
├── mimeType (text, optional) — e.g., image/png, application/pdf
├── extractedData (text, optional) — OCR extracted text/JSON
├── metadata (jsonb, optional) — additional structured data
├── processingStatus (text, default "pending") — pending, processing, completed, failed
├── processingError (text, optional)
├── createdAt (timestamp)
```

### Endpoints
- `GET /api/patients/:id/documents` — list documents for a patient
- `POST /api/patients/:id/documents` — upload document(s) with multipart form data
- `GET /api/patients/:id/documents/:documentId/download` — download original file
- `DELETE /api/patients/:id/documents/:documentId` — delete a document
- `GET /api/patients/:id/documents/:documentId/status` — check processing status

### Processing Pipeline
1. File uploaded via multipart form
2. Stored as base64 in `fileContent`
3. Based on document type, appropriate OCR extraction is triggered
4. Extracted data stored in `extractedData` (JSON string)
5. `processingStatus` updated: pending → processing → completed/failed

---

## 14. Notes System

### Organization Structure
Patient notes are organized into three distinct sections, each with different visual styling:

```
=== USER NOTES ===
{manually entered notes by staff}

=== VOICEMAILS ===
[timestamp] Voicemail left for patient

=== INSURANCE & AUTH UPDATES ===
[timestamp] Updated: primaryInsurance: Aetna → Cigna, primaryGroupId: 12345 → 67890
```

### Visual Styling
| Section | Color | Editable |
|---------|-------|----------|
| User Notes | Gray text | Yes (dedicated textarea) |
| Voicemails | Blue text | No (auto-generated) |
| Insurance & Auth Updates | Green text | No (auto-generated) |

### User Notes Editing
- Users edit only the "User Notes" section via a dedicated textarea
- Automatic entries (voicemails, insurance updates) are displayed read-only below
- Changes to user notes don't affect the automatic sections

### Automatic Voicemail Logging
- When `lastVoicemailAt` is updated on a patient:
  - System checks if this is a new voicemail (different timestamp from current)
  - If new: `[timestamp] Voicemail left for patient` is appended to VOICEMAILS section
  - Works for first and all subsequent voicemails (timestamp comparison)

### Automatic Insurance/Auth Change Logging
- On patient update, the following fields are tracked for changes:
  - Insurance: `primaryInsurance`, `primaryPlan`, `primaryInsuranceNumber`, `primaryGroupId`, `secondaryInsurance`, `secondaryPlan`, `secondaryInsuranceNumber`, `secondaryGroupId`, `leqvioCopayProgram`, `leqvioPatientId`, `leqvioEnrollmentDate`, `leqvioCopayIdNumber`, `leqvioGroupNumber`, `leqvioBin`, `leqvioPcn`
  - Authorization: `authNumber`, `refNumber`, `startDate`, `endDate`, `authStatus`
- Format: `[timestamp] Updated: fieldName: oldValue → newValue`
- Appended to INSURANCE & AUTH UPDATES section

### Notes in Patient List
- Notes column shows a preview of user notes content only
- The `=== USER NOTES ===` header is hidden in the preview for cleaner display
- Notes are read-only in the patient list table (editable only in patient detail view)

---

## 15. Appointments Tracking

### Data Model
```
appointments
├── id (serial PK)
├── patientId (FK → patients.id)
├── appointmentDate (text, MM/DD/YYYY format)
├── doseNumber (integer, required)
├── status (text, default "Scheduled") — Scheduled, Completed, Cancelled, No Show
├── createdAt, updatedAt (timestamps)
```

### Endpoints
- `GET /api/patients/:id/appointments` — list appointments for a patient
- `POST /api/patients/:id/appointments` — create new appointment
- `PATCH /api/appointments/:id` — update appointment (date, status, dose number)
- `DELETE /api/appointments/:id` — delete appointment

### Side Effects on Appointment Changes
After creating or updating an appointment:
1. `checkAuthorizationStatus()` runs — checks if appointment falls within auth date range
2. `checkScheduleStatus()` runs — checks if schedule status needs updating based on appointment history

---

## 16. PDF Generation

### LEQVIO Enrollment Form PDF
- **Generator**: `generateLEQVIOPDF()` using PDFKit
- **Trigger**: On patient creation via e-signature form or public intake form

### PDF Contents
- Patient demographics: Name, DOB, Phone, Email, Address, MRN
- Clinical info: Diagnosis, Ordering MD name
- Provider details: NPI, Tax ID (from selected provider record)
- Practice location: Full address (practice name, street, suite, city, state, zip)
- Insurance information: Primary and secondary insurance details
- LEQVIO Copay Program fields (if opted in)
- Patient e-signature (canvas drawing embedded as image)
- Provider e-signature (auto-generated text: "E-signed: {Doctor Name}")
- Signature date

### Auto-Save
- Generated PDFs are automatically saved as patient documents with type `enrollment_form`
- File naming: `LEQVIO_Enrollment_{LastName}_{FirstName}_{PatientID}.pdf`

---

## 17. Public Intake Forms

### Purpose
Allow organizations to share a public URL where patients or referring providers can submit enrollment information without requiring a login.

### URL Structure
- **Route**: `/intake/{org-slug}`
- Example: `/intake/mount-sinai-cardiology`
- The slug is configured in organization settings

### Public API Endpoints (No authentication required)
- `GET /api/public/intake/:orgSlug` — returns organization name, providers, and practice locations for form dropdowns
- `POST /api/public/intake/:orgSlug` — submit patient data

### Form Content
- Identical to the authenticated New Patient form
- Includes provider and practice location dropdowns (populated from organization data)
- Patient e-signature capture

### Spam Protection
1. **Honeypot field**: Hidden field that should remain empty; if filled, submission is silently accepted but patient is not created (confuses bots)
2. **Rate limiting**: 10 submissions per IP address per hour
   - Returns 429 status with "Too many submissions" message when exceeded
   - Rate limit entries are cleaned up periodically

### On Submission
1. Patient record is created with status "Pending Auth"
2. Patient is linked to the first organization member (as the `userId`)
3. If signature data provided:
   - E-signature form record is created
   - LEQVIO enrollment PDF is generated and saved as a document
   - If recipient email provided, PDF is emailed
4. Notification email sent to:
   - Organization's `notificationEmail` if configured
   - Otherwise, all organization owners
5. Notification includes patient name, DOB, ordering MD, diagnosis, and link to login

---

## 18. Email Notifications

### Email Service
- **Provider**: SendGrid
- **Sender**: `response@providerloop.com` (verified sender)

### Email Types
1. **LEQVIO Enrollment Form**: Sent to recipient email after patient creation, includes PDF attachment
2. **Public Intake Notification**: Sent to organization owners/notification email when new patient submits via public form
3. **Test Email**: `POST /api/test-email` for debugging SendGrid configuration

### Email Format
- All emails use HTML formatting with inline styles
- Patient details presented in structured tables
- Links to the application for reviewing patient details

---

## 19. Data Export & Integrations

### CSV Export
- **Endpoint**: `GET /api/patients/export/csv`
- Exports all patients for current organization as CSV
- Requires authentication

### Google Sheets Sync
- **Endpoint**: `POST /api/patients/sync-to-sheets` — one-way sync to Google Sheets
- **Endpoint**: `GET /api/google-sheets/status` — check sync status
- On-demand sync (not automatic)

### AIGENTS Integration
- External AI automation platform
- Two chains: `LEQVIO_app` (prior auth research) and `Denial_AI` (appeal letter generation)
- Communication: REST API call to trigger → webhook callback with results
- Webhook endpoint: `POST /webhook/agents`
- Supports both AIGENTS 2.0 batch format and legacy format

### API Analytics
- Middleware tracks all API requests (currently disabled in code)
- Captures: endpoint, method, status code, response time, request/response size, errors
- Analytics endpoints: summary, endpoints, response times, errors, raw data

---

## Appendix A: Patient Status Values

| Status | Description |
|--------|-------------|
| Pending Auth | Default status for new patients |
| Active | Patient is actively receiving treatment |
| Completed | Treatment course completed |

## Appendix B: Campus Options

| Campus |
|--------|
| Mount Sinai West |
| Mount Sinai East |
| Mount Sinai Morningside |

## Appendix C: Environment Variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Express session encryption key |
| `OPENAI_API_KEY` | OpenAI API for OCR/Vision |
| `SENDGRID_API_KEY` | SendGrid email service |
| `NODE_ENV` | production / development |

## Appendix D: Automation Log Data Model

```
automation_logs
├── id (serial PK)
├── chainName (text) — "leqvio_app" or "Denial_AI"
├── email (text)
├── status (text) — "triggered", "success", "error"
├── response (text) — raw AIGENTS response
├── requestData (jsonb) — full request payload sent to AIGENTS
├── uniqueId (text) — Chain Run ID for webhook matching
├── webhookPayload (jsonb) — complete webhook response from AIGENTS
├── agentResponse (text) — extracted response content
├── agentName (text)
├── patientId (integer, FK → patients.id)
├── isCompleted (boolean)
├── chainType (text)
├── timestamp, createdAt (timestamps)
```
