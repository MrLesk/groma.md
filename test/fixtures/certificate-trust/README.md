# Certificate trust fixtures

These test-only certificates let a local HTTPS server act as a private registry, Git server or proxy. No computer
trusts them, so a test can check that a connection is refused, and that it works once the user's own settings name
the certificate authority.

| File | Content |
| --- | --- |
| `registry-ca.pem` | The certificate authority that signed `registry-server.pem` |
| `registry-server.pem` | The server certificate for `localhost` |
| `registry-server-key.pem` | The private key of `registry-server.pem` |
| `other-registry-ca.pem` | An unrelated certificate authority, for the check that a wrong one is refused |

`test-bun/scanner-installation.test.ts` uses them for the package registry and `test-bun/git-proxy-trust.test.ts` for
Git. Both load them through `test-bun/certificate-fixtures.ts`.

`registry-ca.pem` and `registry-server.pem` are valid until 2040. The private key of the certificate authority is not
stored, so replacing one of these files means creating all three registry files again.
