# Chrome account-aware institutional workflow

## Objective
Use existing Chrome sessions without exporting passwords, cookies, tokens, or browser profile contents. ChatGPT and other compatible clients may request a task. The browser operator controls which account and tab are available.

## Account binding
- Distinguish a Chrome profile from a website account. Multiple website accounts may exist in one profile.
- Each authenticated task has an intended identity (personal or institutional), exact HTTPS origin, selected tab, and locally verified account context.
- Do not infer identity solely from the presence of a session, a display name, or an email supplied by the agent.
- When identity is unavailable, ambiguous, changed or incorrect, pause and request local account selection. Never select a saved password or export credentials.
- Invalidate the binding on tab closure, origin change, sign-out or account change; where reliable account identification is unavailable, require operator verification before external actions.
- A website account switch uses the site's normal interface and human handoff if required.

## Task workflow
1. Discover public opportunities using existing research interfaces.
2. Open the selected opportunity in a Chrome work tab.
3. Establish authorized account context for the task.
4. Inspect the specific form, prepare institutional draft data, review eligibility.
5. Attach only approved documents; never attach the entire internal macroproject by default.
6. Review the exact destination and final payload; preserve existing action-specific approvals.
7. Submit once and verify evidence. An HTTP 200 or a click is not a receipt.
8. Record the result or blocker and close the task.

## Scope and implementation status
Chrome Direct 0.6.4 adds background scrolling only, on a selected reviewed origin. Existing independent browser supports draft/attachment/submission workflows with its own safeguards. No private-account automation, account detection, arbitrary site access or automatic external submission is added by this document.

Next implementation: explicit account-context model with tests, then adapter integration with local selection and account-change invalidation. Keep public research separate from authenticated tasks, avoid broad host permissions, and preserve the emergency stop. Provider integrations must honor the same authorization boundaries.
