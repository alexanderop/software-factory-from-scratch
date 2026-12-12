---
stage: verify
triggers:
  - provider: schedule
    event: cron_fired
    schedule: { cron: "17 5 * * 1" }
---
Check that a user can add and complete items on the default branch. Produce evidence only.
