# VidSummit 2026 Sponsor Management Hub — TODO

## Phase 1: Database Schema
- [x] Event settings table (single-row config: name, dates, venue, contacts, anchor dates)
- [x] Event anchor dates table (named anchors with calendar dates)
- [x] Users table extension: role enum (admin | staff | user), sponsor company FK
- [x] Sponsor companies table (legal name, display name, contacts, status, stage)
- [x] Pipeline stages table (name, order, color — fully dynamic, no hardcoded stages)
- [x] Sponsor stage history table (audit of stage transitions)
- [x] Package presets table (name, category, description, is_white_glove)
- [x] Preset deliverable templates table (JSON config: type, sub-tasks, offset, lock conditions)
- [x] Sponsor contract line items table (links sponsor to presets/components with custom values)
- [x] Deliverables table (per-sponsor instances: type, config JSON, due offset, status, lock config)
- [x] Deliverable sub-tasks table (checkbox items per deliverable)
- [x] Deliverable submissions table (file uploads, text, links with validation metadata)
- [x] Venue floors table (floor number, name, image key)
- [x] Venue booths table (floor FK, booth number, sponsor FK, coordinates JSON)
- [x] Activity log table (actor, action, entity type, entity id, diff JSON, timestamp)

## Phase 2: Server-Side Data Layer
- [x] Event settings CRUD procedures
- [x] Deadline resolution utility (offset → calendar date given anchor)
- [x] Pipeline stage CRUD + reorder procedures
- [x] Sponsor company CRUD + stage assignment procedures
- [x] Package preset CRUD + auto-spawn deliverables on attach
- [x] Deliverable CRUD + lock evaluation logic
- [x] File upload procedures (S3 storage, validation: ppi, aspect ratio, length, naming)
- [x] Submission approval/rejection procedures (require comment on rejection)
- [x] Venue map CRUD (floor images, booth coordinate save/load)
- [x] Activity log write helper (called from all mutation procedures)
- [x] Year-over-year clone procedure
- [x] Role-based procedure guards (admin, staff, sponsor)
- [x] Seed: default pipeline stages, deadline offsets, booth numbering

## Phase 3: Admin UI
- [x] App shell: AdminLayout with collapsible sidebar nav, role-aware menu items
- [x] Global dark professional theme (index.css)
- [x] Event Settings page: edit event name, dates, venue, contacts, anchors
- [x] Pipeline Stages manager: drag-to-reorder, add/edit/delete stages
- [x] Sponsors list page: table with stage badges, search/filter
- [x] Sponsor detail page: contract header, stage selector, deliverables, contacts, activity
- [x] Package Preset Library page: list, create, edit presets with deliverable templates
- [x] Attach preset to sponsor (auto-spawns deliverables)
- [x] Per-deliverable lock configuration UI

## Phase 4: Sponsor Dashboard
- [x] Onboarding gateway (no company linked state)
- [x] Progress tracker (visual completed vs. missing)
- [x] Deliverables section (submit dialog: upload, text, link, acknowledgment)
- [x] Locked deliverable display (shows reason message)
- [x] Needs-revision alert banner
- [x] Venue & Booth tab (booth assignment, floor map read-only, venue constraints)
- [x] Resources tab (links and file downloads)
- [x] Contacts tab (support contacts, venue info)
- [x] Mobile-responsive layout

## Phase 5: Admin Master Dashboard
- [x] Cross-sponsor roll-up (every sponsor × deliverable summary)
- [x] Chase list (overdue and upcoming deadlines)
- [x] Approval workflow UI (review queue with approve/needs-revision)
- [x] Required rejection comment enforcement
- [x] Activity log / audit trail viewer

## Phase 6: Venue Map + Year-over-Year Clone
- [x] Venue map admin: floor tabs (1, 3, 4) with booth grid
- [x] Booth assignment dialog (assign/unassign sponsor)
- [x] Sponsor color coding on booth grid
- [x] Sponsor read-only map view (highlights their booth)
- [x] Seed booth numbering: floor 1 (1-1..1-13), floor 3 (3-1..3-18), floor 4 (4-1..4-22)
- [x] Year-over-year clone dialog (new event name, dates, returning sponsors picker)

## Phase 7: Polish & Tests
- [x] Vitest unit tests for deadline resolution utility (11 tests)
- [x] Vitest tests for auth.logout (1 test)
- [x] TypeScript clean (0 errors)
- [x] Final checkpoint and delivery

## Redesign Round 2

- [x] Fix Select.Item empty-value crash across all pages
- [x] Redesign sponsor dashboard as single scrollable page (no tabs): agreement summary, deliverables checklist, pass list, contacts, booth info
- [x] Venue map: dynamic booth management (add/remove/rename booths, not hardcoded)
- [x] Venue map: upload floor plan image per floor
- [x] Venue map: place booth markers on image (drag/click to position)
- [x] Venue map: assign sponsor to booth from map view
- [x] Admin master grid view: spreadsheet-style sponsor x deliverable overview with color-coded status cells

## Admin Sponsor Detail + Users Enhancements

- [x] SponsorDetail: add "Details" tab with full inline editing (legalName, displayName, website, contractAmount, booth, notes, isActive)
- [x] SponsorDetail: add editable contact cards (primary, billing, marketing, shipping) with save buttons
- [x] SponsorDetail: add "Sponsor View" tab that renders the exact same UI the sponsor sees
- [x] SponsorDetail: add "Quick Add Deliverable" button (without requiring a preset)
- [x] Users: add "Invite / Add User" dialog that pre-creates a user record with name, email, role, and optional sponsor assignment (user logs in via OAuth and gets matched by email)

## Sheet-Style Redesign (Sponsor Dashboard + Admin Detail)

- [x] Add pass_list table: pass_type, sponsor_company_id, first_name, last_name, badge_name, email, tshirt_size
- [x] Add specifications field to deliverables table
- [x] Add stage_unlock_rules to pipeline_stages (JSON array of deliverable item names that unlock at that stage)
- [x] Rebuild sponsor dashboard: single scroll page — header (name + agreement), contact/social section, deliverables checklist table, pass list table
- [x] Rebuild admin SponsorDetail: same single scroll layout but all fields inline-editable, admin can check off deliverables, edit pass list rows
- [x] Remove preset library from UI (keep data but hide from nav)
- [x] Stage unlock panel: show which deliverables/items become available at each pipeline stage

## Visual Refresh + Sponsor View + Payments + Resources

- [x] Restyle sponsor dashboard and admin SponsorDetail: remove red/dark theme, use clean modern palette (white/light cards, blue/indigo accents)
- [x] Admin SponsorDetail: add "Sponsor View" preview button that shows exactly what the sponsor sees
- [x] Add First 50% Payment and Last 50% Payment as standard deliverable/item types
- [x] Add Resources & Venue section to sponsor dashboard (venue map, resources, links)

## Full Redesign: Elegant Full-Width Theme

- [x] Global theme: warm white/neutral palette, elegant typography, full-width layout, no clunky blue
- [x] AdminLayout: full-width sidebar + content, refined nav styling
- [x] Admin SponsorDetail: full-width, agreement item picker (GA tickets, VIP, ad roll, booth, speaking, dinner, etc.), contacts editing, payment status toggle, admin user assignment + password note
- [x] Sponsor dashboard: full-width two-column (main + sidebar), sidebar has resources/map/timeline links, contacts fill-in form, deliverables with due dates

## Agreement Item System Redesign (Based on Real Sponsor Data)

- [x] Standardize agreement item types: GA Tickets, VIP Tickets, VIP Upgrade, Virtual/Replay Passes, Booth Space, Workshop Session, Fireside Chat, Panel Session, Ad Slot (with duration), Swag Bag Item, Ticket Discount %, App/Website Listing, Signage/Branding, Custom Item
- [x] Admin can add items with quantity (e.g. "14 GA Tickets") in one step — editable number input field in agreement picker
- [x] Booth Space item: admin picks floor + booth number from available booths inline
- [x] Sponsor-fills fields per item type: speaking topic/bio/headshot for sessions, logo upload, form links for app listing
- [x] Sponsor dashboard shows all agreement items read-only (admin-set), with fill-in fields for their part (Section 3: Agreement Item Details)
- [x] Admin SponsorDetail: clear visual separation of "admin sets" vs "sponsor fills" (Admin set / Sponsor filled / Awaiting sponsor input badges)

## Sponsor/Admin View Overhaul (Jun 3)

- [x] Sponsor dashboard: all sections always visible (no conditional hiding) — company info, booth assignment, agreement items (read-only), deliverables, passes
- [x] Sponsor dashboard: remove "Badge Name" column from passes table
- [x] Sponsor dashboard: pass entry UX — sponsor can add rows with first name, last name, email, pass type (no badge name)
- [x] Sponsor dashboard: Section 3 Agreement Item Details always shown (even if empty, with placeholder message)
- [x] Admin SponsorDetail: mirror sponsor view layout — same sections in same order, admin can edit all fields
- [x] Admin SponsorDetail: contact details section always visible (not hidden behind a tab or collapsed)
- [x] Admin SponsorDetail: show sponsor-fills fields (speaking bio, logo, etc.) inline alongside admin-set fields
- [x] Batch ticket quantity entry: admin can type a number directly in the agreement picker + new "Batch Add" row in pass list (select type + count → adds N blank rows)
- [x] Deliverable file upload: now uploads to S3 via uploadFile mutation and stores real URL in submission
- [x] Admin and sponsor views should look nearly identical in structure/layout

## Critical Fixes Round 3 (Jun 3 — Part 2)

- [x] Replace OAuth with email+password login for sponsors: admin sets email+password per sponsor, sponsor logs in with those credentials (no OAuth)
- [x] Sponsors list: add delete sponsor button (with confirmation) on each row
- [x] Sponsors list: fix layout clipping / 4 JS errors (missing DB columns added via migration)
- [x] Admin SponsorDetail: "Sponsor View" button now renders the real SponsorDashboard component (not a simplified preview)
- [x] Fix full-width layout issues on admin pages (AdminLayout overflow-x-hidden changed to overflow-x-auto)
- [x] Sponsor dashboard: sponsor sees their own profile — all admin-set info read-only, their fill-in fields editable

## Agreement Items Redesign (Jun 3 — Part 3)

- [x] Simplify pass types to 3 only: General Admission, VIP, Virtual/Replay — removed VIP Upgrade and VIP Party from Tickets category
- [x] Move payment items out of agreement items into a separate Payments section (new sponsor_payments table + Payments section in admin)
- [x] Agreement items auto-create corresponding deliverables via batchUpsertContractItems mutation
- [x] Booth Space item links to booth assignment — booth picker inline in agreement item picker
- [x] Support multiple booth items per sponsor (each booth space item can have its own booth assignment)
- [x] Add-items UX: cart/staging model — add items to cart, then "Add All to Agreement" button saves all at once
- [x] Per-item detail fields: speaking items show topic/bio/headshot, booth shows booth picker
- [x] Agreement items and deliverables linked via contractLineItemId
- [x] Fix checklist items not decrementing when agreement items are added — deliverables query is properly invalidated on batchAdd; progress % reflects approved/total which is correct behavior (new deliverables start as pending, total increases, % adjusts accordingly)

## Ticket/Booth/Payment Lock Fixes (Jun 4)

- [x] Ticket agreement items (GA, VIP, Virtual) auto-populate attendee passes when added — creates N blank pass rows matching the quantity (fixed ticketPassTypeMap keys: ga_tickets/vip_tickets/virtual_passes)
- [x] Sponsor pass summary shows quantities from agreement items (not separate count), stays in sync — shows filled/allocated with progress bar per type
- [x] Booth picker in agreement item picker and admin SponsorDetail only shows booths that exist in the venue map (from DB), not hardcoded options — already implemented via trpc.venue.getAllBooths.useQuery()
- [x] Payment lock flag on sponsor company: admin can toggle "Locked — awaiting first payment" which blocks sponsor from filling in any fields, shows a prominent banner on their dashboard
- [x] ContractItemFillIn: all inputs and Save button disabled when isLocked=true, shows locked banner
- [x] DeliverableRow: submit button disabled when isLocked=true
- [x] Attendee passes: Add Row and Save buttons hidden/disabled when isLocked=true
- [x] PaymentLockCard rendered in admin SponsorDetail right sidebar (line 901)

## UI & Feature Improvements (Jun 9)

- [x] Fix padding on Sponsors list page — header "Sponsors" and list items go edge-to-edge, need horizontal padding
- [x] Fix payment lock button overflow in admin SponsorDetail right sidebar — button floats outside its container
- [x] Fix general padding issues in SponsorDetail layout (content too close to edges)
- [x] Admin SponsorDetail: view/set email+password credentials for each sponsor user, show existing login info (SponsorLoginCard already implemented)
- [x] Delete unknown/test users from DB — deleted 118 null-name non-admin users, kept SpencerLowder + all admin users
- [x] Sponsor dashboard right sidebar: expanded to include deliverables with status colors (approved=strikethrough, needs_revision=red+badge, submitted=amber, pending=bold)
- [x] Venue map: image upload per floor, interactive booth box drawing (drag-to-draw rectangles) with 8-point resize handles and rotation handle, assign booth numbers to drawn boxes via popup
- [x] Venue map: multi-booth assignment to sponsors (select multiple booth numbers as one sponsor's space) — via booth detail dialog
- [x] Venue map: seamless list+map sync — map/grid/list view toggle, all views share same data source, placed booths shown with 📍 indicator in list/grid
- [x] Agreement item booth picker: replaced dimension presets (8x6, 10x10, 10x20) with dynamic booth number buttons from DB grouped by floor, multi-select with "Add Selected to Cart" button

## Session 4 — Jun 9 Requests

- [x] Rename "Replay Ad" / "Virtual/Replay Pass" → "Digital Ad" in agreement picker; add custom seconds input field
- [x] Admin user management tab: create/edit/delete sponsor users with email+password
- [x] Contacts section: hidden by default, show per-type (Marketing/Shipping/Billing/Primary) via + button, collapsible
- [x] Set default event dates to Sep 29 – Oct 1 in EventSettings (confirmed in DB)
- [x] Investigate and fix file upload in deliverables — uses storagePut with S3 presigned URLs, correctly implemented
- [x] Auto-create all ticket pass rows when agreement is saved (VIP first sortOrder 0–999, GA 1000–1999, Virtual 2000+); no duplicates on re-save

## Session 5 — Jun 9 Fixes

- [x] Delete all admin users except owner (OWNER_OPEN_ID) from DB
- [x] Admin SponsorDetail: add "Users" panel showing all users linked to this sponsor company
- [x] Auto-populate empty ticket rows immediately when tickets are added to agreement (not just on next save)
- [x] Ticket rows: show green checkmark when name is filled, add "Submit / Lock In" button
- [x] Show Sep 29 – Oct 1 event dates on sponsor dashboard pages
- [x] Merge agreement details and deliverables into one section (remove redundancy)
- [x] Enforce payment lock on ticket rows server-side (bulkSave guard) + disable UI rows when locked

## Session 6 — Jun 10 Fixes

- [x] Replace Manus OAuth with email+password login for ALL users (admin + sponsor) — no Manus login anywhere
- [x] Add Set Password button in admin Users panel for admin/staff accounts
- [x] Remove redundant Agreement Details sub-section; rename Action Items section to "Deliverables"
- [x] Pre-populate attendee pass rows from contract ticket quantities (VIP + GA counts)
- [x] Lock pass row count to agreed quantities; adding more tickets adds rows without deleting existing entries
- [x] Per-row Lock In button (saves then locks individual pass row)
- [x] Remove Add Row button from passes section (rows are fixed by contract)
- [x] Fix floor plan image upload: store actual key with hash suffix returned by storagePut
- [x] Fix PostCSS @import order warning in index.css

## Session 7 — Jun 10 Pass + Map Fixes

- [x] Fix floor plan image not displaying after upload — race condition in uploadingFloorId (now uses ref for sync access)
- [x] Pass rows: email required when locking in a ticket (server + client validation)
- [x] Pass rows: add Unlock button so sponsors can unlock a locked row
- [x] Pass rows: remove ticket type selector (type is fixed by contract, shown as read-only badge)
- [x] Sidebar counter: count pass as ready only when first name + last name + email all filled; count as locked in only when submittedAt is set

## Session 8 — Jun 10 Bug Fixes

- [x] Pass Summary sidebar: count only locked-in (submittedAt set) passes per type, not all rows — renamed to "Total Locked In"
- [x] Floor plan image: fix image not displaying — S3/CloudFront returns 403; changed to store image as base64 data URL directly in DB (bypasses CDN entirely)
- [x] Clear broken S3 imageUrl from existing floor records so user can re-upload cleanly

## Session 9 — Jun 10 Fixes

- [x] Fix sponsor name not showing on Sponsors list — displayName stored as empty string, ?? operator doesn't treat "" as falsy; replaced all displayName ?? legalName with displayName || legalName across all admin pages
- [x] Export pass list to CSV (admin SponsorDetail download button)
- [x] Admin override to unlock a sponsor's locked pass row — admin can click unlock icon on any locked row in SponsorDetail pass list

## Session 10 — Venue Map + Sponsor View Improvements

- [x] Venue map: add zoom in/out controls (scroll wheel + buttons), pan support
- [x] Venue map: fit booth label text within booth box (truncate/scale text to fit)
- [x] Venue map: booth pending status (yellow/amber color) + admin-only notes field per booth
- [x] Fix sponsor dashboard quick links button (scrolls to relevant section)
- [x] Sponsor dashboard: read-only booth map view showing their assigned booth highlighted in blue
- [x] Booth deliverables checklist: standard items (Booth Design Approved, Booth Setup Form, etc.) with due dates, admin manage + sponsor view
- [x] Sponsor portal: /sponsor-login is the single login URL for all sponsors
- [x] Sponsor portal: sponsor sees their own branded portal with booth map + checklist + passes
- [x] Sponsor portal: only shows data for the logged-in sponsor's company

## Session 11 — Agreement System Overhaul + Map Fixes

- [x] Fix booth text wrapping in map booth boxes (text overflows outside box)
- [x] Fix booth assignment sidebar showing "pending" instead of actual booth number
- [x] Fix Manus login redirect — /sponsor-login must use email+password only, never redirect to Manus OAuth
- [x] Venue Map link in sponsor sidebar → show all floors with elevator notices for floors 3 & 4
- [x] Agreement items overhaul: unify deliverables into agreement items (no separate add step)
- [x] Auto-add standard booth tasks when a booth is added to agreement (configurable in Event Settings)
- [x] Event Settings: add "Standard Booth Tasks" section to configure default tasks seeded on booth add
- [x] Remove pipeline stage gating (stages are display-only labels, not feature gates)

## Session 12 — Login Fix + Agreement UX

- [x] Fix /sponsor-login still redirecting to Manus OAuth on published site — platform visibility must be set to Public in Settings → General
- [x] Collapse agreement item add to single click (no cart/staging step) — booths add on click, items add on button click, no cart

## Session 13 — Map, Deliverables, Speaking, Payments, Event Catalog

- [x] Fix venue map pan/zoom jank — smooth CSS transform, no jitter
- [x] Multi-item deliverable submission: select multiple deliverables and submit all at once
- [x] Multiple speaking sessions of same type (e.g. 2x Workshop)
- [x] Merge booth checklist into deliverables section (not a separate section)
- [x] Payment received date: admin can mark payment received with a date
- [x] Event Settings: configurable agreement item catalog (add/remove items, set deliverable mappings + notes per item)
- [x] Quick links: show only Venue Map + admin-configured resources (remove booth checklist link)

## Session 14 — Full Deliverable Catalog Editor in Event Settings

- [x] Event Settings: catalog editor shows all categories and items (matching the agreement picker)
- [x] Each catalog item is editable: rename label, set notes/instructions, reorder, remove
- [x] Each catalog item can have sub-tasks (checklist items) that auto-generate when item is added to a sponsor
- [x] Sub-tasks: add/remove/rename inline in the catalog editor
- [x] When a catalog item is added to a sponsor's agreement, its sub-tasks are auto-created as deliverable sub-tasks
- [x] catalogItems JSON in event_settings stores categories → items → subTasks + deliverables structure
- [x] AgreementPicker reads from event settings catalog (not hardcoded CATALOG constant)
- [x] Default catalog updated: Workshop, 1st Floor Keynote Stage, 4th Floor Mainstage with correct sub-tasks and deliverables per item
- [x] Server batchUpsertContractItems uses catalog-driven deliverables + subTasks (falls back to legacy logic if not provided)

## Session 15 — Deliverables Redesign + Payments Placement

- [x] Move Payments section right below contacts on sponsor dashboard
- [x] Redesign Deliverables section: remove flat checklist look, use expandable cards
- [x] Each deliverable is a card that expands on click to show the fill-in form (text input, file upload, or link)
- [x] Expanded state shows specifications/instructions and submit button
- [x] Visually appealing: status badges, progress indicators, clean spacing
- [x] Remove multi-select checkboxes from deliverables (submit one at a time via expanded card)

## Session 16 — Admin/Staff Password Setup on User Creation

- [x] Add password field to Add User form (admin panel) for admin/staff accounts
- [x] Hash and store the password when creating the user record
- [x] Allow admin to reset/change password for any user from the Users page (already existed)
- [x] Pending users now show a highlighted key icon to set their password directly from the list
- [x] Show login URL on the Users page so admin can copy+share it with the new user

## Session 17 — Ticket Quantity + Deliverables Fix

- [x] Allow re-adding ticket items to increase quantity (show qty stepper + Add More button when already added)
- [x] Create a pass_list deliverable when ticket items are first added so they appear in deliverables section
- [x] Ticket deliverable specifications updated with total quantity when more passes are added
- [x] Sponsor dashboard deliverables section shows the pass list entry for tickets

## Session 18 — Catalog Ticket Types + Staff Badge + Qty Adjustment

- [x] Catalog-driven ticket items (hasQty=true, category=Tickets) show qty stepper in agreement picker
- [x] Catalog-driven ticket items create pass rows + pass_list deliverable when added (same as hardcoded types)
- [x] Add Staff Badge to default catalog as a proper ticket type with pass list support
- [x] Staff Badge pass type added to pass list schema and PassRowEditor
- [x] Allow adjusting quantity on existing contract line items (edit qty inline on sponsor detail)

## Session 18 — Catalog Ticket Types Fixed

- [x] DB schema: added staff_badge and keynote_stage to contractLineItems itemCategory enum + migration applied
- [x] Staff Badge added to DEFAULT_CATALOG in EventSettings (Tickets category, hasQty: true, defaultQty: 2)
- [x] Staff Badge added to hardcoded CATALOG in SponsorDetail picker
- [x] Staff Badge added to PassRowEditor select options (admin pass list)
- [x] Staff Badge added to PASS_TYPES in sponsor Dashboard
- [x] Ticket detection in AgreementPicker is now catalog-driven: any item in "Tickets" category with hasQty=true gets qty stepper + pass row creation
- [x] isTicketCategory flag passed from picker → CartItem → handleBatchAddItems → server mutation
- [x] Server batchUpsertContractItems: ticket pass row + deliverable creation now handles staff_badge and any custom ticket type (not just hardcoded 3 types)
- [x] Custom ticket types added in Event Settings catalog will now show qty stepper in agreement picker and auto-create pass rows + deliverable

## Session 19 — System Audit + Sponsor Wizard + Contract PDF

- [x] Fix qty stepper for Staffing Badge and Creator Ticket (hasQty not persisting — DB fix applied, verify in UI)
- [x] Full system audit: identify and fix broken/disconnected flows
- [x] Build unified multi-step sponsor creation wizard (company → agreement items → auto-create deliverables/passes/payments)
- [x] Build simple contract PDF maker (auto-fill from sponsor data, editable text, payment terms toggle, download PDF)
- [x] Fix quantity not updating when adding same item twice — batchUpsertContractItems now looks up existing items by label and adds to quantity instead of inserting duplicates
- [x] Add inline quantity +/- editor to Agreement Items list in SponsorDetail (admin can adjust qty directly without going through picker)

## Session 20 — Wizard Wrapping Fix + Real Agreement Template + Venue Map Delete

- [x] Fix wizard item card text wrapping in Step 2 Agreement Items (label no longer wraps awkwardly)
- [x] Rebuild ContractPdfModal with real VidSummit Sponsorship Agreement template (Attachment A included)
- [x] Smart dynamic fields: sponsor name, fee, payment schedule, benefits list auto-filled from contract items
- [x] Insurance clause toggle (include/exclude, custom coverage amount)
- [x] In-kind obligations section (optional, leave blank to omit)
- [x] Payment terms: editable payment schedule text field (auto-filled from payment records)
- [x] Add Delete Booth button to venue map toolbar when booth is selected on canvas
- [x] Add Unplace button to venue map toolbar (removes coordinates, keeps booth record)
- [x] Add clearBoothCoordinates server procedure + db helper

## Session 21 — Jul 29 Fixes
- [x] MasterGrid.tsx duplicate key fix: filter empty d.name values and use index fallback keys
- [x] Inline duration editor for ad_slot contract items in SponsorDetail (click to edit seconds, saves on blur/Enter)
- [x] Duration input in wizard Step 2 for Digital Ad items (blue sec input, carries through to contract item)


## Session 21b — Jul 29 Enhancements
- [x] Digital Ad catalog item: add hasQty: true, defaultQty: 1 to EventSettings, SponsorDetail, and Sponsors.tsx fallback catalogs
- [x] Contract item list: show logo image thumbnail and ad video hover-preview instead of plain URL links
- [x] SponsorDetail header: Add "Assets (N)" button that downloads all uploaded files (contract item assets + deliverable submissions) one by one

## Codex Handoff Implementation — Jul 30

- [x] #1 Event Settings: fix server validation to preserve nested subTasks/deliverables arrays on save
- [x] #2 Routing: MasterGrid links use /sponsors/:id; unknown sponsor routes render NotFound
- [x] #3 Venue reads: redact adminNotes from sponsor responses; support multiple floors; wrap long labels; conditional freight-elevator notices
- [x] #4 Booth tasks: one shared idempotent helper; per-booth task comparison; admin can select booth when adding manual task
- [x] #5 Pass types: shared passTypes.ts resolver; collapsible groups by agreement order; over-allocation warning; legacy custom key display
- [x] #6 Sponsor requests: group by contractLineItemId; fallback by label match; one section per agreement item with multiple cards
- [x] #7 Completion language: label "% deliverables complete" not "% complete"
- [x] #8 Resources: explicit External Link vs File Upload modes; connect to existing upload endpoint
- [x] #9 Ticket Discount: single concept with editable % for new items; preserve existing records
- [x] #10 Pipeline: keyboard-accessible move controls; refresh order after change; update default stages list
- [x] #11 Sponsor auth: admin-only credential management; email normalization; collision rejection

## Codex Handoff Implementation (Jul 31, 2026)
- [x] Item 1: Event Settings catalog validation — preserve subTasks/deliverables arrays in event.ts
- [x] Item 2: MasterGrid routing — fix /admin/sponsors/:id → /sponsors/:id; SponsorRouter unknown route → NotFound
- [x] Item 3: Venue reads safety — remove auto-cleanup from getAllBooths; add sponsor-safe getBoothsBySponsor that redacts adminNotes
- [x] Item 4: Unified booth-task workflow — extract ensureStandardBoothTasks helper in db.ts, replace two inline seeding blocks in sponsor.ts
- [x] Item 5: Shared pass type resolver — create shared/passTypes.ts with resolvePassTypeLabel + KNOWN_PASS_TYPES; update sponsor Dashboard + admin SponsorDetail
- [x] Item 6: Completion language — change "% complete" to "% deliverables complete" in sponsor Dashboard
- [x] Item 7: (same as 5/6 — pass type resolver)
- [x] Item 8: Resources file-upload mode — rewrite Resources.tsx with explicit External Link / File Upload mode selector
- [x] Item 9: Ticket Discount UX — add editable % input for ticket_discount items in AgreementPicker; use discountPct when adding
- [x] Item 10: Pipeline keyboard controls — add ▲/▼ move buttons to each stage row in PipelineStages
- [x] Item 11: Sponsor credential safety — normalize email, add collision guard in sponsorAuth.ts setCredentials

## Correction Pass (Jul 31, 2026)
- [x] A: Collapsible pass-type groups with allocation warnings (admin SponsorDetail + sponsor Dashboard)
- [x] B: Multi-floor booth rendering — one section per floor, location wrapping, event-settings notices
- [x] C: Request grouping under agreement items in sponsor Dashboard
- [x] D: Booth-task workflow — all paths use helper; admin UI shows booth/floor labels + booth selector
- [x] E: Resources file mode end-to-end verification
- [x] F: Pipeline semantics — canonical order for new installs, refresh after reorder
- [x] G: Re-audit all previously accepted items with browser evidence
- [x] Produce final verification package

## Correction Pass (Jul 31 2026)
- [x] A: Collapsible pass-type groups with allocation warnings in admin SponsorDetail
- [x] B: Multi-floor booth rendering verified — iw/ih fallback already correct, elevator notice correct
- [x] C: Deliverable grouping by agreement item in sponsor Dashboard (shared/deliverableGroups.ts)
- [x] D: Booth-task workflow — venue.ts assignBooth now calls ensureStandardBoothTasks; boothTasks.syncStandard added; checklist shows booth/floor labels; Add Task has booth selector
- [x] E: Resources file-upload mode verified end-to-end (uploadFile procedure + storagePut already wired)
- [x] F: Pipeline reorderMutation now invalidates listStages on success; canonical seed order confirmed
