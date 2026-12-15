# GradTwin by Tobi

## Project handoff · Monday, December 14, 2026

The working project is in ~/Projects/gradtwin. The earlier plan used December 15 for the freeze and December 16 for submission. The event notice on https://in.linkedin.com/company/grow-together-with-us lists December 13–14. SVC’s readable submission page did not confirm an upload cutoff or time zone. Check organizer updates promptly. The event dates and upload deadline may differ.

GradTwin is a university student's companion from the first lecture to the first job. It targets SVC AI/ML Buildathon 2026 Problem Statement 01, AI-Powered Education & Career Intelligence Platform. The seven areas are optional starting points. Tobi wants every feature to support one of them. The résumé and five-perspective Blind Panel are central. Keep the experience connected across all academic years. Admissions was deliberately deferred. Career Radar compares a chosen role, and GPA scenarios use arithmetic on entered scores. Neither a career ranking model nor a trained grade predictor has been built.

## Best next steps before the freeze

1. The offline rehearsal is complete. On the connected host laptop, use Try demo with fictional data to verify live TOBULUS, a five-review Blind Panel run, an interview and search. The offline file also supports Blind Panel → View example reviews on Alex’s original evidence. Those examples are prewritten, unsaved and unscored. Practice this gap and Plan next step work with them.
2. Gmail is in manual mode. Direct Gmail sending needs a configured web client, an authorized browser origin, consent and a final user click. The manual draft review passed with fictional data, stopping before opening Gmail. Attachments must be added by hand. No Gmail account connection or delivery was verified. No email was sent.
3. Review the GitHub-ready archive and the public repository requirement with Tobi. At handoff this checkout had no commits or remote, one partially staged file and many untracked files. The public repository and official submission are outstanding. The earlier API key shared in chat should be rotated before public use. Real configuration belongs outside the repository and archives.
4. The 12-section document and archives are ready locally. The form at https://www.svctechai.com/buildathon.html requires one PDF or DOCX up to 10 MB and a public GitHub link. Confirm any dynamic upload fields in the active form. Tobi has not authorized publishing or submission yet.

## Where to resume

Run from ~/Projects/gradtwin. The app uses Node.js 22.13+, Bash and browser JavaScript, HTML and CSS. Build with npm run build. Start with npm run demo for trusted Wi-Fi judge invitations or npm start for local use. Open http://127.0.0.1:4173/home. Restart after server changes. The local profile belongs to its browser origin. The offline sample opens from GradTwin-preview.html. GradTwin.html opens normal onboarding. Generated HTML comes from src and scripts/bundle.mjs.

Host tools include npm run status and npm run setup. TOBULUS is the visible assistant name. Kimi powers live coaching and panel reviews. Tavily and Kimi power search with labeled curated fallback cards. A host configures providers once. Students and judges do not need individual AI keys. The public Google client ID is optional. No private settings, student files or credentials are recorded here.

Latest checks passed on December 14. All 50 automated tests passed locally and in a temporary Git checkout from the release ZIP. Worker and stylesheet checks passed. The offline demo was also exercised in Qt WebEngine (Chromium) at desktop and mobile widths. The sandbox blocked networking, including localhost. Live providers, LAN invitations, physical phones and email delivery remain unverified. Recheck with npm run build, npm run validate, npm run check:styles and npm test. The stylesheet check uses an optional development dependency.

## Demo and design

- Home, Planner and Campus cover classes, weekly repeats, reminders, study tasks, a daily school and regional feed, student groups, event maps and flashcards. The sample student is Alex Chen, a second-year AI student at Harbin Institute of Technology.
- Grades shows 3.69 confirmed and 3.42 estimated against a 3.50 target in the sample. Try 3.80 in Machine learning to see 3.68 in the simulator. Saved points remain unchanged. Review Overfitting opens a quiz draft. Topic scores alone do not change GPA.
- Roadmap supports the actual program duration, editable saved milestones, changing academic priorities, optional reviewed AI suggestions and planner links. Learning Library holds PDFs, slides, notes and assignments by course. The sample includes an overfitting PDF and shortest-paths note. Guest files are temporary. Saved local files are encrypted in browser storage. Exports carry the index only. PDF study uses a pasted excerpt.
- Career Radar flags PyTorch and data structures in the sample. Living Résumé supports editing and PDF printing. Blind Panel sends the same reviewed text in five separate calls to one model under different roles. Changing résumé evidence or the posting can clear old reviews. Practice this gap starts Interview Prep with three questions, answer feedback, retry, a saved recap and planner actions. Offline practice uses a labeled wording checklist.
- Keep the warm nighttime lo-fi desk, student, hamster and cat, paper-crumple loading animation and connected Home board. Study Mode blurs the workspace with TOBULUS, a shared timer, walking and sitting cat, optional purring, lo-fi piano and rain. Decoration should stay secondary to learning.

## Files

- README.md covers setup, storage and Gmail consent. Core UI is in src/pages.js and src/app.js. Shared data rules live in src/work.js. Feature files include grades.js, roadmap.js, interview.js, library.js, mail.js, feed.js and mode.js in src. Backend entry points are server.mjs and worker/index.js with api/kimi.mjs and api/discover.mjs. Tests are in tests/gradtwin.test.mjs.
- ~/Projects/GradTwin-app.zip is the complete demo archive. ~/Projects/GradTwin-source.zip is the clean source archive. Both include docs/home.png and docs/blind-panel.png. Both omit .env.local, .openai/hosting.json, node_modules and AGENTS.md. The build uses a generic DB binding when the host-specific file is absent. Rebuild and refresh archives after changes.
- ~/Projects/GradTwin-by-Tobi.pdf and ~/Projects/GradTwin-by-Tobi.docx are the six-page submission copies with four embedded screen captures. Section 10 shows the offline examples and the local interview checklist. The earlier DRAFT file is retained separately. ~/Projects/GradTwin-Buildathon-Audit.md contains the updated feature audit, rehearsal and submission checklist.
