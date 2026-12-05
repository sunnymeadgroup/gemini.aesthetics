## Sunnymead architecture and maintenance standard

Before substantial implementation, describe the proposed architecture and directory changes. Read docs/architecture.md first and update it when boundaries change.

- Give each module one clear responsibility. Keep UI, business rules, data access, integrations, configuration and utilities separate.
- Group independent functional areas into feature modules where useful. Keep genuinely shared functionality separate from feature-specific code.
- Use explicit exported interfaces; avoid circular imports and reaching into another feature's private implementation.
- Apply DRY and SOLID where they improve clarity. Extract proven duplication, not speculative frameworks or one-use abstractions.
- Follow existing naming and runtime conventions. Use descriptive names; avoid miscellaneous catch-all utility files.
- Refactor files that acquire unrelated responsibilities rather than repeatedly appending code. File size is a review signal, not a mechanical limit.
- Keep features independently testable and reviewable. Test behaviour and important boundaries, not private implementation details.
- Preserve URLs, API contracts, storage formats, authentication and deployment entry points during structural refactors. Keep browser code free of server credentials.
- Keep generated files reproducible and edit their documented sources. Run applicable existing checks and review the diff before proposing a merge.
- Prefer maintainability, readability and extensibility over short-term speed. Do not add dependencies or empty directory layers without a concrete need.
