# Security Policy

## Reporting a vulnerability

Please do not publish exploitable details, credentials, personal information, or payment data in public issues.

Until a private security reporting channel is configured for this repository, contact the repository maintainer through the GitHub profile and include:
- A concise description and impact.
- Reproduction steps and affected commit/version.
- A safe proof of concept that does not access other people's data.

Do not perform tests against real users, production services, or systems without explicit authorization.

## Security expectations

- Never commit secrets, access tokens, private keys, real customer data, or payment card data.
- Treat all `EXPO_PUBLIC_*` variables as public client-side configuration.
- Backend authorization, prices, stock, order status, and payment confirmation must be enforced server-side.
- Avoid logging session tokens, passwords, addresses, or payment details.
