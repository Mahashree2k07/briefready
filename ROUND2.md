# BriefReady: Round 2 notes

## What to show

1. Open the demo and click **Load example**, then **Review request**.
2. Show that the source stays unchanged. Point to an exact confirmed quote, a vague phrase and a missing category with no quote.
3. Open the draft. Show the blank deadline with **To be confirmed**. Add a date as a manual edit, mark it agreed, then show that the date question drops out of the active list.
4. Check one deliverable, copy the questions and use the print preview. Reopen the demo in a signed-out window before submitting the links.

**Architecture summary:** Next.js App Router, React, TypeScript and Tailwind. The browser pass matches patterns before the app considers an optional hosted OpenAI pass (`gpt-5.4-mini` via Chat Completions). Zod validates the model's JSON and quote checking discards unanchored phrases. Model suggestions stay Unclear for the user's review. No database, external datasets, third-party templates or account integrations. React and opt-in localStorage hold the workspace. A failed or disabled model call does not block the browser workflow.

**Three suggested improvements to name, if the submission form asks for them:**

1. Broaden the tests with consented, anonymised requests and better coverage of date changes and conflicting scope. Measure missed items and incorrectly confirmed items separately.
2. Link each client answer to its source and let users review revisions when a new message updates the brief. Preserve the original request and mark which answers were entered by the user.
3. Run short usability tests with freelancers or student project teams. Use actual friction to improve review order and the export handoff.

These are follow-on proposals, not claims about features or study results already delivered. Follow the organiser's wording if a separate instruction defines which improvements to name.

## Capture real feedback if available

Use a fictional or consented, anonymised request. Ask a tester to find one confirmed requirement, explain one gap, edit the brief, and copy the questions without coaching. Record what happened, the date, any point of confusion and a possible fix. Don't publish names or private requests without consent. If no tester is available, say: “No external user testing was conducted for this submission. Developer fixtures and a Chromium workflow check were used to verify core functions.”

## Submission checklist and solo contribution

- [ ] Verify the organiser's actual deadline and any submission instructions.
- [ ] Review the implementation and ensure the submitted account of the build is accurate.
- [ ] Publish the GitHub repository and deploy on Vercel; verify both URLs signed out.
- [ ] Record any testing and changes that actually happened. Leave absent evidence explicitly absent.
- [ ] Describe Maha's personal contribution in her own words and disclose the significant AI implementation assistance. Do not say she wrote all the code unaided or claim review, user testing or deployment before it happens.
- [ ] Submit the links, architecture, tools/models, feedback if available, and contribution statement in the organiser's form.
