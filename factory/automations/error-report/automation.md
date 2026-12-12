---
stage: verify
triggers:
  - provider: webhook
    event: received
    filter: { source: error-tracker }
---
Run the baseline journey after a reported error. Do not edit the application.
