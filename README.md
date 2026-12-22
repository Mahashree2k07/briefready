# BriefReady

BriefReady turns a pasted client message into an editable project brief. Confirmed requirements quote the source. Unclear wording is quoted alongside the decision it leaves open. Missing decisions are listed by category, with no invented source text. The brief and checklist leave gaps marked **To be confirmed**. Copy the questions, export as text or Markdown, or print to PDF.

## Run it

Requires Node.js 22.12 or newer and npm. No account, database or paid API is needed for the browser workflow.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`, click **Load example**, then **Review request**. The built-in example is fictional. Run `npm test` for developer checks, `npm run typecheck` for TypeScript, or `npm run build` followed by `npm start` for the production build.

## How it works

```text
Pasted request in React state
  -> Browser rules: split into sentences and clauses, keep source offsets
  -> Confirmed and Unclear quotes + Missing core categories
  -> Editable brief, deliverables checklist, questions and exports
  -> Optional localStorage when Remember on this device is checked

Optional, only with configured key and explicit opt-in:
  Same request -> POST /api/analyze -> OpenAI Chat Completions
  -> Structured JSON -> Zod -> exact source quote and duplicate checks
  -> Additional Unclear suggestions only; keep existing edits
```

| Part | Decision |
| --- | --- |
| Front end | Next.js App Router, React, TypeScript and Tailwind CSS. One workflow from the source through export. |
| Browser pass | `lib/review.ts` uses clause boundaries, explicit scope and quantity patterns, date patterns, a vague-term list, responsibility cues and rules for conflicting or tentative wording. Six core categories: pages, features, content, dates, responsibilities and acceptance. Project type and constraints appear when detected. |
| Evidence | Confirmed and Unclear findings carry original substrings and offsets. Missing decisions have no source highlight. Where spans overlap, Unclear gets visual priority. The app never rewrites the source it reviewed. |
| Hosted pass | `/api/analyze` calls one adapter in `lib/provider.ts`. The default model is `gpt-5.4-mini` via OpenAI Chat Completions Structured Outputs. It looks for wording missed by the rules. Zod checks the payload. Non-exact, repeated, partial-word or already covered quotes are discarded. A valid quote only proves the wording exists, so hosted suggestions stay Unclear. The browser checks the returned schema and source evidence again. |
| Reliability | Browser findings are ready immediately. The hosted call has a 5.5-second deadline and the browser enforces its own deadline. An unavailable, timed-out or malformed hosted response leaves the rules-only review intact, with a visible status. Provider error details are not sent to the browser. |
| State | React state and opt-in localStorage for one workspace. No user accounts, external storage, analytics, third-party datasets, templates or account integrations. OpenAI is the only optional external processing. |

Only Confirmed quotes populate the initial brief. A field can show both a quoted fact and a *To be confirmed* marker for the part that remains open. Client questions come from fixed templates in priority order, not model-written instructions. Manual edits are labelled and must be marked agreed. An agreed brief field stops generating questions for that category. Copy and print include the brief, checklist and open questions, not a separately copied source message. The source review continues to show the original wording even after the draft is edited.

## Optional hosted check

1. Copy `.env.example` to `.env.local`. Add `OPENAI_API_KEY` there and keep the file private and out of Git. `OPENAI_MODEL` is optional; it must be a Chat Completions model that supports Structured Outputs.
2. Restart the app, tick **Include optional hosted check with OpenAI**, then review a non-sensitive request. Ticking the box authorizes sending the next reviewed request to OpenAI. Without a key this mode is off and no pasted text is sent.
3. For a public judge link, leave `OPENAI_API_KEY` unset. A configured public endpoint can incur API costs. This MVP does not enforce per-user quotas across server instances. For a live model demo, prefer local or access-controlled testing using a dedicated key and provider-side monitoring. Never put a key in source, screenshots, the README or a `NEXT_PUBLIC_*` variable.

## Publish the judge demo

1. Review the source and disclosure. Create an empty GitHub repository named `briefready` with the visibility the organiser allows. Commit the source folder containing `package.json`, using the setup and push instructions GitHub shows for the repository. Do not commit API keys, private client text, `node_modules` or `.next`.
2. Import the repository in Vercel. Use the Next.js preset, root directory `.`, and a supported Node.js version of 22 or newer. Deploy without a key for the public rules-only demo. For a protected model test, add the server-side environment variables to that deployment and redeploy.
3. Open both URLs in a signed-out window to check judges can reach them. Rerun the sample before sending the links.

See [GitHub's import instructions](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github), [Vercel's GitHub deployment guide](https://vercel.com/docs/git/vercel-for-github), and [Vercel's environment variable guide](https://vercel.com/docs/environment-variables).

## Checks and current limits

- The Vitest suite contains 27 hand-authored golden requests and tests for quote anchoring, contradictory dates, preserving edits, exports and mock provider behaviour. These are developer checks, not user research. `ROUND2.md` gives a short procedure for collecting real feedback.
- The rules focus on English website requests and can miss unusual features, idioms, longer email chains or context outside the paste. One request is limited to 8,000 characters. An exact quote shows what was said, not whether the client still agrees. Review the draft before sharing.
- Dates are quoted as written. The app does not resolve relative dates, time zones or regional date formats.
- Only opt-in browser storage survives reloads. Checklists are not shared or synced. On a shared device, leave **Remember on this device** off and use **Clear workspace** when done.
- Print uses the browser's print dialog. Choose **Save as PDF** where the browser offers it. If direct clipboard access is blocked, the app provides selectable text.

## AI and reuse disclosure

Generative AI assisted with the Round 1 draft and generated and iterated much of this MVP's source, tests, copy and documentation. The optional in-app model only proposes additional source phrases for human review. No pre-existing project code, UI template or third-party dataset was used. The dependencies listed in `package.json` are libraries and frameworks. Solo participant contributions, deployment and user feedback should be described as actually performed, separately from AI-assisted implementation.
