---
name: verify-app
description: Drive Little list with agent-browser and check visible results in an isolated browser.
---
The host runs scripts/journey.ts. For QA, send VERIFY_APP when prompted. The next message contains your tool result. The builder triggers a smoke run by submitting source.
Start a private preview of the built app and a fresh agent-browser session.
Find controls by role and accessible name. Follow references/clear-completed.md.
The builder uses a smoke run to check the control appears. QA repeats the journey
from scratch and records before, after and reload. Report observations for each
criterion. If the browser cannot run, block the run. Close only your own session.
