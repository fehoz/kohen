# kohen design notes

These design notes explain why kohen keeps its sri lint report sorted, small and free of runtime dependencies.

Scope: sri lint for checksums and digests, nothing else.

- Deterministic output: findings are sorted before printing.
- No network access and no dependencies.
- Base64 and base64url encodings differ in two characters and padding, so the parser treats that case explicitly.
