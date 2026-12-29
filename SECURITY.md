# Security

## Reporting

Use the publisher's monitored support or security contact displayed on the Chrome Web Store listing.

Do not include conversation contents, account credentials, cookies, session tokens, or personally identifying screenshots in a report. Use disposable data to reproduce an issue.

## Security design

- Runtime code is dependency-free and packaged with the extension.
- The extension has no backend, analytics, ads, or telemetry.
- It does not read cookies or authentication tokens.
- Website access is restricted to the three supported hosts.
- Exported HTML escapes all conversation text and has a restrictive Content Security Policy.
- Deletion requires explicit, multi-step user confirmation and exact target verification.
- The manager runs inside a closed Shadow DOM. Selection and confirmation state changes accept only trusted browser input events, and destructive confirmation is rechecked against isolated in-memory state.
- Uncertain selectors fail closed.

## Supported versions

Only the latest Chrome Web Store release receives security fixes.
