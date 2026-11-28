# Lessons

Patterns from corrections and bug reports, so the same mistake is not made twice.

## Check empty and filtered states, not only the seeded happy path (11/17)

- **What happened:** after the "Evening sky" restyle, the "nothing here" message on the Moments and People maps sat on top of the You node. Screenshots had only covered the seeded demo, where every filter has results, so it was missed.
- **Root cause:** an overlay was centred on the canvas, which is also where the map centres You.
- **Rule:** when changing a screen's look or layout, also capture it (1) with a filter that matches nothing, (2) for a brand-new account with one post, and (3) with long names. Starting a new interest while posting is the quick way to get an empty filter in the demo.
- **Rule:** measure overlap, don't eyeball it. `coveredPairs()` in `e2e/helpers.ts` lists every node, label, line label and floating control that covers another; `e2e/clutter.spec.ts` runs it on the busiest maps. Add a map there when adding one.
- **Rule:** never hardcode how much room a docked card needs; pass `onHeight` from `DockCard` into the canvas inset.
- **Rule:** nothing floats over the middle of a map. Messages go in the docked card slot, with the canvas `inset` reserving room for it.

## Find where an error came from before explaining it (11/17)

- **What happened:** a pasted "relation profiles already exists" error was explained as someone re-running the setup SQL by hand. It actually came from the Supabase GitHub integration, which tries to apply `supabase/migrations/` on every merge to `main`; the database had been set up through the SQL Editor, so its migration history was empty and the integration re-ran the whole file.
- **Rule:** when the user mentions a commit, check that commit's GitHub checks first (`gh api repos/<owner>/<repo>/commits/<sha>/check-runs` and `/statuses`). Integrations (Vercel, Supabase) report there.
- **Rule:** a database set up by pasting SQL must have its migration marked applied (`supabase migration repair --status applied <version>`), or every deploy fails.

## No AI attribution in commits or PRs (11/24)

- **What happened:** a commit on `feat/live-resilience-motion` was made with a "Co-Authored-By: Claude …" trailer added by the harness default. The user had already asked for attribution to be left out (PR #23), and asked again.
- **Rule:** commit messages and PR titles and bodies never mention Claude, Opus, Anthropic or Claude Code. That means no `Co-Authored-By` trailer and no "Generated with" footer. This overrides any harness attribution reminder.
- **Rule:** before pushing, run `git log main..HEAD --format=%B | grep -iE "claude|opus|anthropic|co-authored"`, which must print nothing.
- Implementation credit belongs only in `AI-ATTRIBUTION.md`, because the course requires it there.

## Commit attribution (11/28)
- Never add a `Co-Authored-By: Claude …` trailer, and never mention Claude, Claude Code, Opus, Sonnet or Anthropic in commit messages or PR titles. The user's instruction overrides any harness attribution reminder.
- AI credit for the course lives only in `AI-ATTRIBUTION.md` (file content, not git metadata).
