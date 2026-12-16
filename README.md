# GradTwin by Tobi

GradTwin connects degree applications, course planning, assessment forecasts and career preparation. It addresses SVC Buildathon 2026 Problem Statement 01. TOBULUS can personalize study milestones and coach a student through a mock interview based on a résumé or a Blind Panel concern. The app includes a sample student workspace for judges.

## Run from a fresh checkout

Use Node.js 22.13 or newer and Bash. Run these commands from the folder containing `package.json`. The build and core tests run with Node’s built-in modules. The source includes a pinned PDF.js worker for reading timetables.

```sh
npm run build
npm run validate
npm test
```

Open `GradTwin-preview.html` for the offline demo. For a local server, run `npm start`, open [GradTwin](http://127.0.0.1:4173/home) and select **Try demo**. Select option 3 if prompted to start without AI. Live providers are optional and configured under **Host a demo** below.

![Alex’s sample study desk with a GPA alert and the path from classes to résumé feedback](docs/home.png)

## A two-minute walkthrough with Alex

1. **Home** shows a 3.42 estimated GPA against a 3.50 goal. Choose **Review Overfitting** to see the quiz draft, then **Practice card** for a question that works offline. Exit Study mode.
2. In **Grades**, enter 3.80 for Machine learning in the simulator. The estimate becomes 3.68. **Reset scenario** restores 3.42 and leaves the saved course points alone.
3. **Career Radar** finds four of the six recognized terms in the sample posting. Open **Living Résumé** to see the campus route planner. Leave the original evidence in place for the next step.
4. In **Blind Panel**, choose **View example reviews**. These five prewritten examples are only available for the original sample evidence. They make no AI calls, generate no scores and stay separate from live reviews.
5. In the **Technical lead** card, choose **Plan next step** to schedule a route check or **Practice this gap** to rehearse the question. Choose **Use local practice only** when using the server for an offline rehearsal. Complete all three questions to see the recap.

[See the five labeled sample reviews](docs/blind-panel.png)

## Preview the interface

Use the sun or moon in the header to switch between [daylight](docs/home-day.png) and [lamplight](docs/home.png). Your saved profile remembers the theme. New profiles get a skippable tour. Choose **My profile → Take the app tour** to replay it. The sample workspace skips the tour.

After building from source or unpacking the demo ZIP, open `GradTwin-preview.html` in a browser to start at Alex Chen’s study desk. Choose a day, check off a task, flip a flashcard or choose **New card**. **Quiz me** gives you a place to type your answer before checking it offline. Online, it sends the question to TOBULUS immediately. In the file preview, changes to the sample reset on reload and live AI requires the server. To see student setup, open `GradTwin.html`. On smaller screens, **Menu** lists all thirteen pages.

**Try the new study loop.** On Home, choose **Review Overfitting** to open Study mode with an editable question. Start a timer, turn on **Purr sound** or try **Practice card**, then exit. Open **Grades → Machine learning → Log result**. Enter “Overfitting” again with a better score and adjust the course point estimate. Return to Home to see the updated advice.

**Daily feed** opens with personal actions and relevant resources. New results arrive together. Filter by Study, Campus, Region, Career or Admissions. **Plan** opens a planner draft. Check the date, time and time zone before saving. **Location & updates** lets you choose a city or region and turn off automatic lookups. With no region, the search uses the country. The HIT demo uses Harbin.

**Study mode** opens from any page and shares your TOBULUS conversation. Give your session a topic, choose 5, 25 or 50 minutes and start the timer. You can keep using other pages in this tab. The header shows the remaining time. Choose **Lo-fi hip-hop** for an original 84 BPM instrumental. **Sound mix** controls the beat and rain separately. Messages stay as drafts until you send them. **Practice card** works offline. The animated tabby sits still with reduced motion. Purring is optional and stops when the overlay closes. Press Escape or **Exit study mode** to leave.

**From class to career** links Planner, TOBULUS, Career Radar, Living Résumé and Blind Panel. The board reflects the selected day, past chats, the saved job description, résumé sections and completed reviews. Choose **Hide path** for a quieter workspace.

**Stop & save** records active seconds and excludes pauses. A completed timer logs itself. Finish a session before signing out or refreshing. Study log shows today, seven days, all-time totals, and up to 300 recent sessions. Each session belongs to its local start date. You can earn six desk pins for time and regular practice, including four days of at least ten minutes each within any seven days. Pick a pin to wear beside your name. Rest days never remove one.

**Planner → Import timetable PDF** accepts text or scanned PDFs, photos, screenshots, XLSX, ODS, CSV, TSV and text files up to 12 MB. PDF limits are 20 pages and six embedded scans. Convert older XLS files to XLSX first. The [sample timetable](docs/sample-timetable.pdf) should show five courses and 59 class meetings. Week 1 starts next Monday unless the timetable supplies a Monday. You can change it. Check highlighted details, including any missing weeks that defaulted to a single meeting. **Add to planner** saves the reviewed rows, skipping duplicates. You can undo the last import.

The browser extracts text and grid positions. When **Arrange with TOBULUS** is checked, Kimi receives the extracted text and reads photos or scanned pages first if needed. Crop out private details before choosing a file. Uncheck it for local parsing. Check names, rooms, teachers, times and odd or even weeks against the original. Missing days or times block saving. Period numbers use the editable HIT table. **Skip break weeks** preserves the original week numbers. The planner holds up to 2,500 entries within the profile storage limit.

**My profile → Replay paper intro** shows the notebook animation again. **Skip intro** ends the animation early. A reduced-motion preference skips the paper toss.

### From an application to a first job

**Admissions** is available before profile setup and inside the app. When automatic updates are on, opening Admissions with a profile starts a search for programs and funding by subject, school and country. Change the subject or destination to search again. Check dates and eligibility on the source page before applying.

**Check requirements** sends only the criteria and qualification notes you enter to Kimi when you request a live comparison. Leave out identifiers. The offline comparison just checks document terms. Neither version makes admissions decisions. The shortlist stores up to twelve links with document status and optional dates. Before setup, the shortlist stays in the current draft. Continue profile setup to save it.

**Planner** shows today, the full week and an attendance summary. Mark a class present, absent or excused from its editor. Class names become subject suggestions in Grades. Add exams and assignments to the course tracker. **Find study time** suggests the first available opening on each of up to three days over the coming week. The search respects the deadline, preferred hours and five-minute buffers. A missing end time reserves 60 minutes for classes or 30 minutes for other entries. Choose a slot before it is saved. **Download all classes** creates a single calendar file with meeting times, rooms and reminders in the device’s time zone.

**Local scan support** is also available on the host laptop at [localhost](http://127.0.0.1:4173/planner) with Python 3, Poppler and English Tesseract data. Turn off AI arrangement to use the local fallback on PNG, JPEG or up to four scanned PDF pages. The offline HTML file supports text PDFs, spreadsheets and pasted text. For Chinese image recognition, use the online version with a vision-capable Kimi model.

**Grades → Next assessment forecast** appears for active subjects. It uses each student’s own assessment percentages. Six distinct assessment days are needed. Same-day scores are averaged. From the fourth observation onward, each historical check fits a straight line to at most eight earlier days of results, with an L2 penalty of 4 on the slope and an unpenalized intercept. The next percentage is bounded to 0–100. The app uses the trend only if it has a lower mean absolute error than repeating the last result. The checks select between the two methods and do not measure future accuracy on a new population. Different test formats, subject difficulty and limited histories can affect these estimates. They never change GPA.

On the original fictional profile, Machine learning has nine assessment days. The next estimate is **68.4%**, with a historical average miss of **6.9 percentage points** over six trend checks and **9.0** for repeating the last result. Choose **Schedule review** to find time. Roadmap brings in related library materials and recent study time. On Home, reveal a card and choose **Again**, **Good** or **Easy**. Again keeps it due today. Good advances one interval and Easy advances two, up to 60 days. The study log groups recent sessions by topic.

**Career Radar → Explore career matches** ranks up to three examples. A matching major contributes four points, a matching goal three and related coursework one. A skill mentioned in experience or projects contributes two points, or one when mentioned only in skills or summary. These are local keyword rules for exploring roles. They do not estimate hiring odds. Choose **Find jobs** or add an example project to the current year’s Roadmap. The résumé editor checks for supporting examples and retains counts for the last ten revisions. Interview Prep offers an optional follow-up based on wording, and compares earlier recaps for the same role and feedback mode. The follow-up stays out of the saved score and recap.

## Host a demo

Use Node.js 22.13 or newer and Bash. From a fresh checkout, run `npm run build` first. The server also builds missing HTML on startup. No packages are required for the app or its core tests. The demo ZIP includes both HTML files.

1. From the project folder, run `npm run setup`. Choose the Kimi platform that issued your key. Paste the key at the hidden prompt and press Enter. Paste the Tavily key at the next prompt. The final optional value is a Google OAuth web client ID for Gmail. To keep a saved value or skip a missing key, press Enter without typing. The file is written after that last Enter.
2. Run `npm run status`. The output confirms only which keys are present. It does not check billing, API permissions or validity.
3. Use `npm start` for this laptop. Open [GradTwin](http://127.0.0.1:4173/home) and choose **Try demo**. For other devices, use `npm run demo` instead. Keep the terminal open. Press Ctrl+C to stop.
4. On a trusted private Wi-Fi network, the demo command prints an invitation URL for each private IPv4 interface. Give judges only the invitation for the network they share with you. Everyone uses the host’s API quota. The invitation changes when the server restarts. This is local HTTP. Use fictional data, keep the link within the demo and avoid exposing the port publicly. If the venue separates devices, use the host laptop.

The keys stay on the server. `.env.local` is a private, unencrypted configuration file ignored by Git. Never send this file, the entire working directory, or screenshots of your keys to others. Use the demo archive to share the code. Rotate any key pasted into a chat or exposed publicly. Restart GradTwin after a change.

The server reads `KIMI_API_KEY` (or `MOONSHOT_API_KEY`), `TAVILY_API_KEY`, `KIMI_REGION` (`cn` or `global`) and optional `KIMI_MODEL` (default `kimi-k2.6`). Environment variables already set in the terminal take precedence over file settings. The hosted Worker uses its own runtime bindings and does not receive local settings.

### Job suggestions and campus photos

With automatic updates on, opening Career Radar starts a search for the target role, major, country and graduation stage. Career Radar shows up to 20 results at a time. Edit the role or country to try a different search. Your school, résumé, name and grades stay out of the job search. **Compare** opens an editable draft without changing your target role.

A posting with no explicit closing date says **Check deadline**. Check eligibility, opening status and the deadline on the employer’s page. Thin results include separate job boards and adjacent searches. Neither counts as a posting.

On the server, Campus looks for landscape photos on [Wikimedia Commons](https://commons.wikimedia.org/) using your school name. From the file, select **Find school photos** to run this lookup. Each photo links to its credit and license. Check the photo, as schools can have similar names. **Next photo** cycles among results and saves the selection. **My photo** lets you add your own JPEG, PNG or WebP. It is resized in the browser and stored in your profile. Changing schools clears this cover. The offline campus illustration is fictional. Disable automatic news, job and photo requests under **My profile → Daily feed**.

### Daily search and maps

With automatic updates on, Home starts two searches for school and regional updates and requests flashcards. Each search can also request a Kimi summary. Career Radar, Campus events, Campus groups and Admissions load on their first visit. Coaching suggestions load on the first page that uses them. The guided tour skips these lookups.

The browser reuses results for six hours per profile, including successful searches with no matches. Changes to the major, country, school or relevant preferences can start a new search. Saved public results may remain available for up to three days if a search fails. Expired opportunities are filtered again before display.

### Controlling provider usage

- `PRELOAD_ENABLED` defaults to `true`. Set it to `false` in the server environment and restart or redeploy to serve discovery, flashcards and coaching suggestions from cache only. If the cache is empty the student still has local practice, planner actions and directory links. Manual discovery searches also use cache only. Deliberate chat, timetable, interview and résumé requests can still spend credits.
- Each warm server process keeps a bounded six-hour cache for public searches and profile-based suggestions. Matching requests share work in progress. Private chat, timetable uploads and personal review text are excluded. A cold start, redeploy or second instance can have a separate empty cache.
- Each IP starts with 30 tokens per process and regains one every two minutes. A request spends one token when it first contacts a provider, even if a search uses several query variants. Cache hits are free. When the bucket empties, uncached requests get HTTP 429 with a `Retry-After` header.
- Provider logs contain the endpoint and numeric counts for cache hits, misses, outbound attempts, Tavily calls and Kimi calls. Use the outbound counts to measure usage. A request that joins one already in progress is counted as a hit.

The feed includes recent announcements, upcoming opportunities and actions based on your planner and grades. The available results depend on current published sources. Directories and practice prompts remain available when a provider is unavailable.

**Map** loads a street map from [OpenStreetMap](https://www.openstreetmap.org/copyright). For unfamiliar venues the app looks up the public place and surrounding area with [Photon](https://github.com/komoot/photon) when you open a map. It never requests your device location. Confirm an approximate match with the organizer. The embedded street map requires internet. The Harbin locator works offline with approximate landmarks from [HIT](https://mapcarta.com/Harbin_Institute_of_Technology_R13053921), [HIT metro](https://mapcarta.com/N2538010643), [Harbin railway station](https://mapcarta.com/29633866) and the [provincial museum](https://en.wikipedia.org/wiki/Harbin). Map data © OpenStreetMap contributors.

### Homework and the Learning Library

Open **Learning Library** to upload PDF, DOCX, PPTX, XLSX, TXT, Markdown, PNG, JPEG or WebP files, or write a note. Choose a course, search by filename or filter by course. The demo starts with a short PDF on overfitting and a text exercise on shortest paths. PDF previews use the browser’s viewer. Download the original if preview is unavailable.

Choose **Study** on a note to review an editable question based on its first 10 KB. For PDFs, images and office files, paste a passage or question. TOBULUS receives the text when you press Send. It does not automatically read a full PDF.

A library holds up to 250 files, each up to 20 MB, subject to available space. Guest files last for the session. On a saved local profile, file contents are encrypted with the profile key in IndexedDB. The signed-in hosted version keeps the file list in the profile and file bytes in that browser. Profile backups, other browsers and other origins do not carry the files. Clearing site data can erase files. Keep originals separately.

Use **Attach → Prepare email**. Check the instructor address, subject and selected files. With **Open Gmail manually**, download the listed files and attach them in Gmail. The draft link carries the recipient and message text in its URL, which may appear in browser history. Manual mode never sends email from the app.

### Optional direct Gmail sending

1. The demo host enables the [Gmail API](https://developers.google.com/workspace/gmail/api/quickstart/js) in Google Cloud, configures the consent screen, and creates a [web OAuth client](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). Add test users if the app is in testing. Register the exact JavaScript origin used by the browser, for example `http://localhost:4173` or your HTTPS origin. Keep using the same origin for saved data. Plain HTTP LAN judge links use manual mode.
2. Enter the **public web client ID** at the last `npm run setup` prompt or set `GOOGLE_CLIENT_ID` on the server. Leave the other prompts blank to retain existing keys. Choose the same Kimi platform as before. Keep client secrets out of the app. Restart the server. On this laptop [open Learning Library](http://localhost:4173/library).
3. With homework selected, choose **Connect Gmail**. Grant email identity and [Gmail send permission](https://developers.google.com/workspace/gmail/api/auth/scopes). This scope is sensitive and public distribution may require Google verification. The connection uses the [browser token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model) and stays in memory. Disconnect in the app to forget it in the tab. You can also revoke Google access from your Google Account.
4. Review the sender, recipient, text and files. Only **Send with Gmail** triggers the [Gmail send endpoint](https://developers.google.com/workspace/gmail/api/guides/sending). The app limits combined attachments to 15 MB and sends directly from the browser. No background submissions or automatic retries. If a response is lost, check Sent before retrying. Confirm whether the course requires its own submission portal.

## Demo path

- **Home** starts with local practice prompts or a saved deck. With automatic updates on, Kimi can generate up to 20 cards from your major, year, program length, course titles, goals and target role. The deck is reused for six hours. **New card** saves a personal question and answer. Online, **Quiz me** sends the question without the answer.
- **TOBULUS** can tutor, quiz and help plan a week. Choose a starter or type a question, then press Send. Messages include study context, goals, skills and upcoming tasks. The profile name, age and school fields are excluded from the automatic chat context. Don’t enter sensitive information in chat. The latest 12 exchanges are kept in the workspace. Up to six previous exchanges provide context for a new answer.
- **Planner** supports classes, exams, assignments, tasks, study blocks, weekly repeats and in-tab reminders. Desktop alerts depend on browser support and permission. Use the calendar file for reminders after closing the page.
- **Grades** tracks subjects by term. Set your scale, GPA target and topic goal under **Scale & targets**. Defaults are 4.0, 3.50 and 75%. You can include previous GPA and credits once for earlier terms. Avoid entering the same credits twice. The confirmed GPA weights final subject points by credits, including zeros. The estimate adds in-progress subjects with points. Pending grades and zero-credit courses are excluded. The goal calculation includes all in-progress credits. The latest score for each topic determines its review flag. A percentage alone never converts to GPA points. Enter course points using your university’s rules and mark them final when confirmed. Updates are calculated from your entries. There is no connection to the university gradebook.
- **GPA scenarios** on Grades let you change any in-progress, credit-bearing course points and compare cumulative GPA against your target. Pending courses are included only after you enter a trial score. Reset clears all trials. Scenarios stay out of saved grades.
- **Roadmap** displays each year of your program with editable milestones, an academic priority and links to the planner and Study mode. Review the brief before asking TOBULUS for an extra suggestion per remaining year. Choose which suggestions to keep. The built-in alternative works without AI.
- **Interview Prep** accepts a reviewed role, résumé and posting or a selected Blind Panel gap. Answer three questions. Each review can become a practice task, and you can retry before advancing. AI mode requests questions once and feedback for each submitted answer. The local wording checklist measures four simple language cues and cannot judge correctness. Only the latest six completed summaries are saved, excluding raw answers.
- **Learning Library** groups readings by subject and prepares homework for email. See the optional Gmail instructions above.
- **Career Radar** finds job sources and compares a pasted description with a saved résumé using an English and Chinese keyword list. Choose a missing skill to plan practice. Send a job description to TOBULUS for more detail.
- **Living Résumé** updates the preview as you type. Save before leaving. Print to PDF or send a project draft to TOBULUS for rewriting.
- **Blind Panel** shows the review text before sending. Remove any remaining identifiers. **Preview & review → Run five reviews** starts five separate Kimi calls, each with the same evidence and a different role. Scores are coaching feedback. Changes to the evidence reset the reviews. The example cards in the sample workspace are separate and work offline.
- **Campus** loads events and student groups through [Tavily](https://docs.tavily.com/documentation/api-reference/endpoint/search) and Kimi. Events with exact start times include a planner check for the first 30 minutes. Some groups appear together in one university directory. Check the next meeting with the organizer. For a thin result set, the page also links to relevant university resources.
- **My profile** edits student information and exports a password-protected backup. Local saved profiles belong to one browser and origin. Guests and sample workspaces reset on reload. To transfer a saved profile from the original file, open the updated `GradTwin.html` in the original browser, sign in, choose **My profile → Export encrypted profile**, then **Import profile** on the new server’s setup screen. The import is local to the browser.

The standalone `GradTwin.html` supports navigation, planning, editing and curated discovery without a server. Live features require a running server and keys. The Kimi integration uses the [mainland China](https://platform.kimi.com/docs/api/chat) and [international](https://platform.kimi.ai/docs/api/chat) Chat Completions APIs.

## Development

```sh
npm run build
npm run validate
npm test
```

The build generates both standalone HTML files and a Worker in `dist/server`. This version of the server reads the newest build on refresh. Restart once if you are still running an earlier server or when changing server code or settings. The Worker uses Sites identity and the DB binding with the migration under `drizzle/`. Public source builds use a generic DB binding for validation. An existing host can supply its own ignored `.openai/hosting.json` for deployment. Tests exercise the built JavaScript with a lightweight DOM harness, SQLite, local profile encryption and mocked provider responses. They do not call paid APIs.

For the optional CSS checks, install the development dependency with `npm install --ignore-scripts` and run `npm run check:styles` after the build. The app and its core tests run without this package.

The illustrations, hip-hop instrumental, loading animation and fonts work offline. See [night scene and font credits](assets/study-night.md), [daylight and campus illustrations](assets/study-day.md) and [PDF.js and CMap credits](vendor/pdfjs/README.md). The colorful board draws inspiration from [Viktoria Kishka’s onboarding workflow](https://dribbble.com/shots/27955282-EMPLOYEE-ONBOARDING-AUTOMATION).

### Check deployed results

Use `npm test` for offline checks with simulated provider responses and the timetable samples in `tests/fixtures`. To check one live guest after deployment, open Home, wait for the first results, then reload once. The reload should reuse the saved profile and make zero preload requests. The separate `scripts/verify-personas.py` script uses three live guests and consumes provider quota.

## Architecture





![Architecture](gradtwin-architecture.gif)
