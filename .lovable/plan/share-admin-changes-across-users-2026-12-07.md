# Share admin changes across users

## What will change
- Save site-wide games, payment methods, banners, popups, and gift-code listings in Lovable Cloud so every visitor sees the same settings.
- Protect admin edits with server-checked sign-in, not a password or PIN stored in the browser.
- Keep private player balances, deposits, withdrawals, and restrictions out of shared storage until players can sign in with a safely verified identity.
- Preserve existing browser data; do not silently merge unverified local balances into shared accounts.

## Technical approach
- Add a public-readable settings record and a separate protected admin-role table, with explicit grants and row-level access rules.
- Route admin writes through authenticated server functions and update the home page to read shared settings.
- Use Cloud storage for uploaded public site images where needed; keep deposit proofs and other private data out of this phase.
- Verify the admin save and public read flow across separate browser contexts, then run the relevant project checks.

## Pending identity detail
- The user confirmed players have phone/password only and cannot use SMS or email. Do not implement shared balances or account controls until a safe phone-verification method is available.