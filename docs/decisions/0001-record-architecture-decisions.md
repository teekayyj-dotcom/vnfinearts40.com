# 0001. Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

The site goes through three phases (Coming Soon → live landing → archive), possibly over more than a year. Different people may work on each phase. Decisions made in week one, such as no SSR, no i18n library and a build-time mode flag, will look arbitrary to someone who joins in Phase 2 or 3 unless the reasoning is written down. The reasoning also says when a decision should be revisited.

## Decision

Record significant architecture decisions as Architecture Decision Records (ADRs) in `docs/decisions/`, in a lightweight MADR format:

- Use one file per decision, named `NNNN-kebab-case-title.md`, numbered sequentially and never reused.
- Each ADR has these sections: Status, Date, Context, Decision, Consequences, Alternatives considered.
- Status is one of `Proposed`, `Accepted`, `Deprecated` or `Superseded by NNNN`.
- Accepted ADRs are not rewritten. To change a decision, add a new ADR and mark the old one `Superseded by NNNN`. Typos and broken links can be fixed in place.
- `docs/decisions/README.md` is the index and holds the template.
- `docs/ARCHITECTURE.md` summarises the current state and links to ADRs for the reasoning.

A decision is "significant" if it is hard to reverse, affects several folders, adds a runtime dependency, or changes a performance, accessibility or deployment constraint. Examples: choosing a router, adding a test stack, adding a CMS, adding prerendering, changing the host.

## Consequences

- New contributors can learn why things are the way they are without asking the original authors.
- Revisit triggers (e.g. "add prerendering when artwork pages need their own previews") are written next to the decision they relate to.
- There is a small cost: about 15 minutes of writing per significant decision.
- ADRs only help if they are kept up to date. Reviewers should ask for an ADR when a PR makes a significant decision without one.

## Alternatives considered

- **Only `ARCHITECTURE.md`.** It describes the current state but loses the history and the rejected options. Kept as a summary, not a replacement.
- **Decisions in PR descriptions or chat.** These are hard to find later and are lost when tools change.
- **Full MADR template.** It has more fields than a small team needs. The lite form keeps the useful parts.
