---
name: verify-app
description: Drive Little list with agent-browser and check visible results in an isolated browser.
---
Use the verify-app tool supplied by the runtime. It runs scripts/journey.ts.
Start a private preview of the built app and a fresh agent-browser session.
Find controls by role and accessible name. Follow references/clear-completed.md.
The builder uses a smoke run to check the control appears. QA repeats the journey
from scratch and records before, after and reload. Report observations for each
criterion. If the browser cannot run, block the run. Close only your own session.
