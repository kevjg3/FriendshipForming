# Final deliverables: portfolio, presentation, synopsis

## Context
Kevin shared the course's end-of-project requirements (11/17) to use once the app is finished. This file holds them word for word, plus the portfolio research and the build plan, so any future session can pick this up cold. The checklist lives in `tasks/todo.md` → "Final deliverables".

**How to start (future sessions):** read this whole file → `docs/PLAN.md` (including the 11/11 critique revision) → `AI-ATTRIBUTION.md` → `git log --author=kevjg3` and `git log` for teammates → `docs/process/before-evening-sky/` screenshots → the deployed app at https://friendship-forming-app.vercel.app. Then build. Infer contributions only from that evidence. Ask Kevin, or leave a marked placeholder, wherever evidence is missing.

## Source requirements (verbatim, from Kevin 11/17)

### Kevin's portfolio brief
> After creating the application, a submission requirement is creating an individual portfolio case-study page for my Moment/Friendship Forming project.
>
> Treat the page as a visually distinctive, editorial project story—not a README, app landing page, or fixed template. Take inspiration from the referenced portfolios: strong project framing, thoughtful typography, large visual moments, clear process storytelling, polished transitions, and an easy-to-scan structure.
>
> First inspect the actual repository, prototype, commits, deployed application, project documents, screenshots, and my available contribution history. Infer what I personally did from evidence. Do not invent contributions, finished features, metrics, research, or outcomes. Leave clearly marked placeholders or ask me for information when evidence is missing.
>
> Design the page around a narrative arc:
> - What the project is and why it matters
> - The problem or opportunity
> - My individual role and contribution
> - How the idea and interface evolved
> - Key design decisions and iterations
> - How critique changed the direction
> - The resulting application and experience
> - Technical/design collaboration and implementation
> - Challenges, tradeoffs, learning, and next steps
>
> Use the project's constellation and connected-moments identity as the visual language, but keep the portfolio visually mature and separate from the product UI. Use editorial typography, generous spacing, expressive image layouts, constellation-inspired lines or nodes, restrained accent colors, scroll-based reveals, and responsive mobile behavior. Let the actual content, screenshots, artifacts, and contribution evidence determine the final sections and emphasis.
>
> The finished page should feel personal, credible, and presentation-ready. It should make my contribution understandable to someone unfamiliar with the project while showing both design thinking and technical execution.

Reference portfolios (analysis below): https://dwightbattle.com/work/fanatics-paris-olympics/ · https://www.sharonlo.me/#/music-as-history/ · https://jessejhogan.com/work/nyc-dcp-ud-tool. Kevin's note: "mine will be adapted towards my project timeline/work process."

### Course: submission guidelines
> **Independent Submissions.** Each student will submit a separate portfolio case study highlighting their contributions. Though these examples are often web pages, you may submit your case study as a PDF, as a link to a website, or in another format (ask on Ed for approval for formats other than a PDF or a website). This will be due 12/7 on Gradescope, but the submission portal will be open until we start grading the portfolios. Any submissions we receive before grading begins will be accepted and graded for full credit.
>
> Each student must also complete the team dynamics questionnaire. Due 12/7 at 11:59PM.
>
> **Group Submissions** (ONE copy per group). Each group must prepare and present a 1 minute presentation for the in-class critique session on 11/11 during class time. Each group must submit presentation slides for the 12/7 presentation by 12/6 at 11:59PM. This must be submitted as a Google slides link on Gradescope. This presentation will be for course staff, for your peers, and for invited guests from industry and other parts of Penn. Each group will also need to submit a synopsis doc on Gradescope. Due 12/7 at 11:59PM.

### Course: final presentation (12/7, 1:45–4PM)
> Submit a Google Slides link to Gradescope by Sunday, December 6 at 11:59 p.m. Present in class on Monday, December 7.
>
> Show your project to the class and to invited guests in a three-minute Google Slides presentation. The purpose of this presentation is for you to make clear that you came up with a useful, innovative, polished user interface solution. This is the main way the teaching staff, your classmates, and guests both from industry and Penn, will get to know what your team achieved. It is also the way you will be evaluated on usefulness and innovativeness.
>
> You must use Google Slides, not a different presentation platform. Custom fonts may or may not render correctly on our computers; we can check for you with sufficient advance notice via private Ed post, but generally we recommend that you stick with built-in fonts.
>
> We expect presentations will:
> - **Be engaging:** Catch and keep the audience's attention.
> - **Make the problem clear:** It should be clear why a new user interface was needed. This might require storytelling about prospective users or use of data that conveys the presence, scale, and importance of the problem. If other products address the same problem, you may need to convey why they are insufficient.
> - **Put the best foot forward for your UI:** Describe your UI. Show what it is like to use it, either through high resolution screenshots or videos of key steps in the UI. It must be clear that after using the UI, your user will have accomplished their goal.
> - **Conclude:** End on a strong note. This could include evidence that you have collected from users (if any) about the appropriateness of the design, or a restatement about how the UI solves its target problem.
>
> Slides must be visually polished, and presentations must be well-rehearsed.

### Demo-day checklist (live app)
The talk is Google Slides with screenshots or videos, so a recorded walkthrough is the safest way to show the app. If the live app is shown too:
- **Outage drill, the day before.** Sign into two accounts on two devices. On one, set DevTools → Network to Offline for about 10 seconds while the other sends a message, then go back online. Check that the "reconnecting" banner clears by itself, the missed message appears, and a message sent while offline goes through without tapping Retry. This writes to the real database, so use test accounts.
- **Reduce motion off.** macOS → Accessibility → Display → Reduce motion must be off on the presenting laptop, or the app (correctly) turns off its transitions.
- **Network backup.** Phone hotspot first. If there is no internet at all, play the screen recording. `npm run demo` runs the offline sample-people version locally, but its photos (Unsplash) and display font (Google Fonts) need internet, so it is a last resort.
- **Warm up.** Open the app on both devices a few minutes early, so the sign-in and first load are done before going on stage.

### Course: synopsis document (due 12/7)
> In addition to what you submit for the presentations, we also require you to submit a Google Doc providing a synopsis of the end results of your project. This document accounts for a relatively small amount of your assignment grade, though if you do not submit it, we may lack the information we need to give the other components of your final project the full credit they deserve.
>
> This synopsis document should include:
> - A one paragraph reflection on creating the project schedule, what went off-schedule, how you managed the scope of the project, and what you would do differently next time.
> - Your user summaries and representations used in this project
> - The sketches submitted by the members of your group (labeled with who created what)
> - Images or a link to your lo-fi prototype(s)
> - Any AI prompts used in the creation of this assignment as well as a label of what each was used for
>
> This synopsis document must include links to:
> - A recorded video demonstration of your user interface. It must be high-resolution. There must be narration of the actions taken. Include everything you want us to see if we were to use this video to grade your UI.
> - The presentation slides that you presented.
> - The GitHub repositor(ies) that contain your code. Remember that your code must contain attributions for AI-generated code and code reused from other sources.
>
> Please check that the links in your submission are clickable and publicly accessible (including making your GitHub repositories public!!).

## Deadlines
- 12/6 11:59pm: Google Slides link (group)
- 12/7 1:45pm: 3-min presentation
- 12/7 11:59pm: synopsis Google Doc (group), portfolio case study (individual), team dynamics questionnaire

## Plan (run after the app is finished, not now)
1. **Evidence pass** (read-only): git log by author (`kevjg3`), `docs/PLAN.md` (incl. 11/11 critique revision), `AI-ATTRIBUTION.md`, `tasks/todo.md`, the deployed app (friendship-forming-app.vercel.app), and the frozen `hello` deploy. Build a contribution map with sources. Missing facts become marked placeholders or questions for the user.
2. **Screenshot capture**: a Playwright script in the scratchpad that walks the main flows at 1440×900 and 390×844 in demo mode and saves hi-res PNGs. These get reused by all three deliverables.
3. **Portfolio** (built 11/28, not published yet): a static page in its own private repo, `kevjg3/moment-case-study` (local copy: `~/stuff/moment-case-study`). Kevin will host it on its own Vercel site (root directory `site`). This replaces the Artifact plan. Edit the text in `copy.md`, keep sources in `EVIDENCE.md`, and run `tools/check.mjs --publish` before publishing. Once Vercel is connected, every push to `main` publishes, so ask Kevin before pushing.
4. **Slides**: built in Google Slides with built-in fonts. Arc: problem → walkthrough → goal reached → close. I can draft the outline and speaker notes; the user builds or imports it in Google Slides.
5. **Synopsis**: a Google Doc draft with the required sections. Prompts come from `AI-ATTRIBUTION.md`; sketches, personas, and lo-fi images come from teammates.

## Needs from user later
- Teammates' sketches, personas, lo-fi prototype, and who owned what
- Demo video recording (narrated, hi-res)
- Any user-testing evidence

## Verification
- Every claim in the portfolio traces back to a commit, doc, or something the user confirmed
- All links are public and clickable, and the repo is public
- Portfolio is checked at 390 and 1440 widths

## Portfolio references (studied 11/17)

Three past case studies the course pointed to. My case study borrows their structure, not their look, and follows our own timeline (proposal → lo-fi → 11/11 critique → build → polish).

### Dwight Battle: "Bringing Gaming to the Games" (Fanatics, Paris Olympics)
- **Opening:** a small project tag above a huge wide all-caps title, then a one-line "How I…" subtitle. Below that, a 3-column strip: **My role / Focus / Outcome**. A reader knows who did what within 5 seconds.
- **Arc:** Opportunity (context, why now, what people doubted) → design sections titled by the idea, not the phase ("A league of leagues", "Give the Games a front door", "Make it unique, but familiar") → collaboration (which teams decided what together) → "What the result proved".
- **Voice:** first-person "I" for decisions they owned. Leadership gets credit for approvals. No made-up metrics: outcomes are qualitative and honest.
- **Look:** cool gray background (#f2f3f4), near-black text, one accent blue. Display font is "Obviously Wide" at 72px; body is 18px. Images sit in large rounded panels, every one with a caption. Dark-mode toggle. The page is long (~7,000px) but easy to skim.

### Sharon Lo: "Music as History"
- **Layout:** a sticky left column with the title and a guiding question; a large hero image of the real working product on the right.
- **Structure:** opening paragraph says what it is, who the team was (named), and "I primarily worked on X and Y". The rest is numbered sections (I. Data Scraping, II. Analysis, III. Findings & Caveats, IV. Further Explorations).
- **Takeaways:** state your contribution plainly in one sentence; include caveats and limits; end with what you'd explore next.
- **Look:** quiet white page, light serif headings in gray, small sans body text (Karla), lots of whitespace, with the product screenshots as the only color. Prev/next arrows to other projects.

### Jesse Hogan: NYC Planning Urban Design Tool
- **Hero:** full-bleed textured color field (burnt orange) with a device mockup of the real product. Italic serif name.
- **Arc:** central question → team and timeline (5 people by discipline, 10 weeks) → Problem Framing → Project Goals (3) → **phases labeled by week** (Weeks 1-4 Scoping, Weeks 3-6 Lo-fi, Communication Design, Weeks 7-10 Mid-fi) → Reflections (future directions + takeaways).
- **Process honesty:** shows dropped ideas (a character concept that didn't survive) and names the pivots that came from feedback. Usability testing is listed as future work rather than faked.
- **Look:** serif display ("new-spirit") with sans body (proxima-nova, 17px), white body after the colored hero, sketches → lo-fi → mid-fi images with "View fullsize". Long page (~10,000px).

### What to take for Moment
1. **Hero:** product name, a one-line "How I…" subtitle, and a Role / Team / Timeline / Tools strip (Dwight + Jesse).
2. **One plain contribution sentence near the top** (Sharon), backed up later with specifics.
3. **Timeline-labeled phases** (Jesse), using our real dates: brief/sketches → lo-fi prototype → Meeting II Hello World/Styles → **11/11 critique pivot** → build (11/15-17) → Evening sky polish → final.
4. **Section titles phrased as design ideas** (Dwight), e.g. "Interests as a sky, not a list", "Every drag has a button", "Meeting in the middle" (connect moments → shared space).
5. **Show what changed and what was dropped** (Jesse): before/after of lavender → Evening sky, and the pre/post-critique flow.
6. **Honest outcomes:** test counts, a11y checks, live two-device sync, phone + laptop parity. No invented user metrics; user feedback only if we actually collect it.
7. **Visual direction (chosen 11/28, replaces the night-sky-to-cream idea):** a star chart. The app is the night sky, and the page is its printed chart: pale blue-gray paper, dark ink and one red. A line runs down the page: dotted for research and ideas, dashed for feedback and iteration, and solid for the finished app. Each dated section names its process step, such as Critique or User testing. Red dots mark feedback that changed the direction. Before-and-after screenshots are joined by the reason for the change. For now, the page doesn't mention the app on phones.

## Existing evidence to rescue
`.playwright-mcp/` (gitignored, so it could get wiped) holds ~90 screenshots from 11/16-11/17: the **pre-Evening-sky look** of every screen (feed, interests, moments, connect, space, profile, post) at desktop and phone sizes, plus the two-tab live-sync shots and the interest-ring iterations. These are the before/after material. Rescued 11/17 → tracked `docs/process/before-evening-sky/` (with README index).
