---
worker: foreman
triggers:
  - provider: github
    event: issue_labeled
    filter:
      labels: { in: ["factory:go"] }
---
Read the labeled issue as a feature request for Little list. Follow the blueprint.
