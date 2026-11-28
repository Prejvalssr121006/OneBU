# OneBU

A mobile-first student workspace for Bennett University, Greater Noida. The demo pairs a personalised academic day with club applications, campus service requests, study materials and career tracking. The names, events, contacts, academic materials, companies' example openings and building illustration are demo data.

## Run it in VS Code

Install Node.js **22.13 or newer** and open the extracted project folder in VS Code. In the integrated terminal, run the following commands from the directory containing `package.json`.

```sh
npm ci
npm run seed
npm run dev
```

Open the local URL printed by Vite, normally **http://localhost:5173**. The root development command launches Vite, Express and a persistent local MongoDB instance. The first seed downloads a MongoDB binary and needs internet access. Later runs reuse the binary and database. Stop the dev process before using the seed command with the embedded database. With an external MongoDB URI, both processes can connect concurrently.

The default development environment generates a JWT signing secret and demo password under the git-ignored `.data/` directory. To customise settings, copy `.env.example` to `.env` before seeding. In PowerShell use `Copy-Item .env.example .env`. On macOS or Linux use `cp .env.example .env`. Setting `MONGO_URI` selects an existing local or Atlas database.

## Demo accounts

The first visit opens the sample student account. Select the avatar and change **Development demo role** to explore the staff workspaces. To try public signup, sign out and choose **Create an account**. Example enrollment `E24CSEU0765` suggests CSE, Core and the 2024 batch. Already seeded `E24CSEU0123` belongs to the demo student.

| Role           | Development login         | Demonstration                                                      |
| -------------- | ------------------------- | ------------------------------------------------------------------ |
| Student        | student@onebu.demo        | Vedant's timetable, attendance, applications and complaints        |
| Faculty        | faculty@onebu.demo        | Edit classes, import attendance CSV, verify and moderate resources |
| Warden         | warden@onebu.demo         | Maple Block complaint inbox and service updates                    |
| Mess in-charge | mess_incharge@onebu.demo  | North Mess inbox and private photo attachments                     |
| Club admin     | club_admin@onebu.demo     | Publish CSI forms and events, review applications                  |
| Placement cell | placement_cell@onebu.demo | Publish opportunities, visits and orientation content              |
| Admin          | admin@onebu.demo          | All service locations, escalations and staff account creation      |

For password login, use the generated value in `.data/demo-password`, or set `DEMO_PASSWORD` before the first seed. Re-seeding retains existing passwords and user edits. Production disables role switching and development-account login. Only student accounts are created through public signup.

## Architecture

```mermaid
flowchart TD
  UI["React and Vite client"] --> Q["TanStack Query over same-origin HTTP"]
  Q --> API["Express API"]
  API --> Auth["JWT cookie and role guards"]
  Auth --> Domain["Zod-validated module services"]
  Domain --> Mongo["Mongoose and MongoDB"]
  API --> Files["multer and private upload directory"]
  Cron["node-cron every minute"] --> Domain
```

- `src/` contains the React Router screens, responsive navigation, light/dark tokens, forms and modal components. The query cache refreshes after writes. Ctrl+K or ⌘K opens search.
- `shared/config.mjs` holds the enrollment pattern, code mappings, branches, streams, hostels and messes. The enrollment format is a configurable guess. Students can correct all suggested fields.
- `shared/modules/` contains the audience rules, complaint transitions, attendance math, club applications, moderation rules and career eligibility. Seed dates are relative to the first run.
- `server/` contains Express, Mongoose persistence, bcrypt password hashing, JWT cookie authentication, upload storage and the escalation job. Database uniqueness constraints protect email and enrollment. Versioned compare-and-swap updates guard concurrent votes, RSVPs and timeline changes.
- `worker/` is a separate deployment adapter for the private hosted demo. It shares the module rules and React client, and uses D1 and R2 because the hosting platform runs Workers. Visitors receive an individual student session and seeded attendance and career tracker. Staff role switching is available in local development. The hosted adapter reconciles overdue cases on dashboard access and exposes a scheduled handler for platforms with cron triggers.
- `tests/` includes module checks and an HTTP integration test using a fresh real MongoDB process. It exercises cookie authentication, all seven role identities, CSV imports, applications, uploads, private photos, PDF downloads, moderation, staff provisioning and complaint transitions.

## Modules and sample data

| Workspace           | Included                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Today and timetable | Branch, stream and batch targeting, daily schedule, week/day selector, next class, exam countdown, warnings, deadlines and staff editing                                                               |
| Notices and exams   | 30 targeted notices across five categories, pinning, expiry, text search and department exam schedules                                                                                                 |
| Clubs and events    | Eight editable placeholder clubs, CSI first, six events, RSVP, monthly calendar, open/closed/scheduled forms, live deadlines and application review                                                    |
| Complaints          | 20 cases across two hostel blocks and two messes, independently scoped inboxes, private attachments, name masking, upvotes, remarks, escalation badges and an aggregate public page at `/transparency` |
| Attendance          | Five demo subjects, manual totals, faculty CSV imports, threshold status and a what-if simulator                                                                                                       |
| Resources           | 40 sample records with downloadable PDFs, branch/semester/subject browsing, upload checks, faculty verification, upvotes, reports, moderation and a faculty directory                                  |
| Careers             | 15 illustrative opportunities, branch/batch eligibility, company links, saved-to-selected tracking, company visit calendar, orientation registration, résumé tips and branch roadmaps                  |

The default threshold is 75%. For attended count A, total T and target percentage P, the allowed misses are `max(0, floor((100A − PT) / P))`. The required consecutive attended classes are `max(0, ceil((PT − 100A) / (100 − P)))`. Zero classes displays an empty percentage.

CSV headers are `enrollment,subject,attended,total`. The importer validates the full file before updating records and replaces matching totals on repeat imports. A sample CSV is available from the import dialog.

Complaints follow Submitted → Acknowledged → In progress → Resolved → Reopened. Reopened cases can be acknowledged again. The block warden or mess in-charge manages the local inbox. Overdue hostel and mess cases are flagged for the chief warden and campus services director respectively. The seeded admin account handles escalations across both scopes. Public statistics contain counts and average elapsed resolution time for currently resolved cases. Private attachments require ownership or assigned authority access.

## Screenshots

Captured from the running application with seeded records.

| Desktop overview                       | Mobile overview                                   |
| -------------------------------------- | ------------------------------------------------- |
| ![Desktop overview](docs/overview.jpg) | ![Mobile overview at 390 pixels](docs/mobile.jpg) |

![Attendance simulator projecting the impact of missing five classes](docs/simulator.jpg)

## Two-minute demo

| Time      | Action                                                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Open Today. Point out the student's classes, exam countdown, three closing-soon forms and Computer Networks warning. Open the campus spotlight event and RSVP.                                                        |
| 0:20–0:40 | Open Attendance. Choose Computer Networks at 18/25. Add three future attended classes in the simulator to reach 75%.                                                                                                  |
| 0:40–1:10 | In Complaints, submit a Maple Block water issue and hide the student's name. Switch to Warden, open the authority inbox and acknowledge it with a remark. Show an older escalated case and the public aggregate page. |
| 1:10–1:30 | Switch back to Student, open Clubs & events → Forms and apply for CSI's Design Jam volunteer team. Show the application confirmation.                                                                                 |
| 1:30–1:50 | Open Resources, select a semester and download a PDF. In Careers, filter for eligibility and save a role. Open the tracker to see the saved item.                                                                     |
| 1:50–2:00 | Press Ctrl+K, search for a notice and open it. End on the mobile overview.                                                                                                                                            |

## Configuration and deployment

| Variable                    | Purpose                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| MONGO_URI                   | MongoDB connection URI. Required in production. Use a dedicated database.                                          |
| JWT_SECRET                  | Random signing secret of at least 32 characters. Required in production.                                           |
| DEMO_MODE                   | Set false to disable development role switching.                                                                   |
| DEMO_PASSWORD               | Optional password for newly seeded development accounts.                                                           |
| ADMIN_EMAIL, ADMIN_PASSWORD | Optional bootstrap admin credentials for a new production database. Run the seed command with NODE_ENV=production. |
| ATTENDANCE_THRESHOLD        | Target percentage from 1 to 99, default 75.                                                                        |
| COMPLAINT_SLA_HOURS         | Acknowledgement deadline, default 24 hours.                                                                        |
| UPLOAD_DIR                  | Private persistent directory for uploaded files, default ./uploads.                                                |
| PORT, APP_ORIGIN            | Express port (default 4000) and optional trusted reverse-proxy origin.                                             |

```sh
npm test
npm run build
npm start
```

Configure `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` and HTTPS on the deployment service. Express serves the built Vite client and API on the same origin. Use persistent storage for MongoDB and `UPLOAD_DIR`. The application authenticates with an eight-hour httpOnly SameSite cookie, enables Secure cookies in production, rate-limits authentication, validates mutation origins and stores uploads with random server-generated names. PDF, JPEG and PNG uploads require matching content signatures and MIME declarations and have a 5 MB limit. Files are delivered by authorised endpoints.

Use a fresh database for each independent demo environment. The seed is additive and preserves edits and existing dates. The sample faculty email addresses use an illustrative domain. The company links lead to careers portals. Application stages record the student's own tracking.

## Future work

ERP/CollPoll integration would require approved API access, student consent, identity mapping and reconciliation for attendance and timetable changes. The current dashboard uses seeded data, student entries and authorised staff uploads. Further deployment work includes university SSO, upload malware scanning, institutional retention rules and operational monitoring.

## Attribution

The supplied Student-Dashboard repository was a reference for the project brief. OneBU's implementation, illustrations and sample study material were created for this project. The OneBU mark is original. DM Sans is bundled with its font licence in `public/fonts/`. Icons are provided by Lucide.
