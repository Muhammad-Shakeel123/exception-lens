# EXCEPTION LENS

**Context before commitment.**

EXCEPTION LENS is an Atlassian Forge app that helps reviewers assess customer discount exception requests using the context recorded in Jira and supporting policy evidence stored in Confluence.

Its purpose is to make decision-relevant information, missing evidence, and policy boundaries easier to understand before a human reviewer makes a decision.

EXCEPTION LENS supports human judgment. It does not approve or reject requests.

## Product Screenshots

The following screenshots show three verified production assessment scenarios from EXCEPTION LENS.

### 1. Within Limit — EL-2

A 15% discount request assessed against the standard 20% policy limit.

![EXCEPTION LENS — Within Limit assessment](screenshots/exception-lens-within-limit.png)

### 2. Approval Required — EL-3

A 25% discount request exceeds the standard 20% policy limit and requires an authorized human reviewer.

![EXCEPTION LENS — Approval Required assessment](screenshots/exception-lens-approval-required.png)

### 3. Evidence Incomplete — EL-4

A missing business justification is highlighted as an evidence gap rather than being assumed or invented.

![EXCEPTION LENS — Evidence Incomplete assessment](screenshots/exception-lens-evidence-incomplete.png)

## The Problem

Exception requests can be difficult to assess when the request details, business justification, and applicable policy evidence are incomplete or unclear.

Reviewers need to understand:

- What is being requested?
- What policy boundary applies?
- Is the required evidence available?
- Does the request require additional review?

EXCEPTION LENS brings these considerations together in a Jira issue panel.

## How It Works

The app presents an evidence-based assessment through four main areas.

### 1. Context of the Request

Displays relevant Jira issue information, including request details and business justification.

### 2. Assessment and Decision Signal

Presents an assessment status based on the available request information and verified policy evidence.

Possible outcomes include:

- **WITHIN LIMIT** — The request is within the identified standard policy boundary.
- **EXCEPTION APPROVAL REQUIRED** — The requested discount exceeds the identified standard policy boundary.
- **EVIDENCE INCOMPLETE** — Required supporting information is missing.
- **NEEDS REVIEW** — The request cannot be interpreted reliably.
- **CANNOT ASSESS** — Required source evidence or a unique policy threshold cannot be verified.

These are assessment signals, not approval decisions.

### 3. Evidence from the Source Record

Retrieves the applicable customer discount policy from Confluence and presents the identified policy threshold and supporting evidence.

### 4. Review Findings and Next Considerations

Highlights evidence gaps and considerations that an authorized reviewer should examine before making a decision.

## Human-in-the-Loop Principle

**Human decision. Always.**

EXCEPTION LENS does not autonomously approve or reject discount requests.

An authorized human reviewer remains responsible for:

- Verifying the original request.
- Reviewing the applicable policy.
- Checking supporting evidence.
- Confirming approval authority.
- Making the final decision.

The app is an assessment and evidence-support layer, not a replacement for an organization's approval process.

## Atlassian Integration

EXCEPTION LENS is built using Atlassian Forge.

- **Jira:** Displays the assessment in a Jira issue panel and reads relevant issue information.
- **Confluence:** Searches for and retrieves the customer discount policy used as supporting evidence.

### Declared Forge Permissions

The manifest declares these scopes:

| Scope | Purpose |
|---|---|
| `read:jira-work` | Read Jira work information |
| `search:confluence` | Search Confluence content |
| `read:confluence-content.all` | Read Confluence content |
| `read:page:confluence` | Read Confluence pages |

The application is designed for read-only evidence retrieval. It does not use these scopes to modify Jira requests or Confluence policy pages.

## Technology

- Atlassian Forge
- Jira issue panel
- Forge UI Kit / React frontend
- Forge Resolver
- Forge Bridge
- Jira and Confluence APIs

The Forge manifest specifies the `nodejs26.x` runtime.

## Test Scenarios

The following scenarios were verified against the production deployment. The 15% within-limit scenario was additionally verified on a separate external tenant.

| Jira issue | Scenario | Expected assessment |
|---|---|---|
| EL-2 | 15% requested discount against a 20% standard limit | WITHIN LIMIT |
| EL-3 | 25% requested discount against a 20% standard limit | EXCEPTION APPROVAL REQUIRED |
| EL-4 | 25% requested discount with missing business justification | EVIDENCE INCOMPLETE |
| EL-8 | Ambiguous requested discount information | NEEDS REVIEW |

The CANNOT ASSESS handling was additionally tested through isolated runtime tests covering missing policy evidence, missing policy thresholds, ambiguous thresholds, and a valid policy control.

The missing/duplicate policy scenario has not been independently verified through a live Jira and Confluence scenario.

## Installation and Access

### Judge Installation

EXCEPTION LENS is publicly available through its Atlassian installation link.

[Install EXCEPTION LENS](https://developer.atlassian.com/console/install/1ad11b86-a91b-4210-9f6d-f736de2ab243?signature=AYABeAJXz0qo%2FXo3qQJ8VZFlbikAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBJzke4ebCMwiaqY2dnT3boAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJFzOQpJ9qS116Ks2QIBEIA738xx7KirbMtVflt0ujrTJVOFUINEL%2BXolatc8GupxH4S%2FNO15w%2BJrta8U3BkHat1JrGVNWEaNveMCu8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEWwuqi6vQRtCuQqAqqtOZzAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMjOZ4rxJfPfV7U0owAgEQgDsrzl8WHLn3cGHAMtW0wPQqnIypOAbjtwDL1glWvQH4VrUXTQ%2BjI%2FaxCZtLM462%2BdEbMgwsdlG1pv4TNAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEASqMCXEG7Pg%2FDfThEb0IM04AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwxl9xp23yMX5XzQ4cCARCAO4dQ3qREKF7TVTTZmmNVoBjON35Ds1J5KrLECNVJolV30TPt4pZI0Y7IEbCgV7QWvYfm%2BU%2FblFOsEslCAgAAAAAMAAAQAAAAAAAAAAAAAAAAACnTJERQdgizbBsAA7fvBXf%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJ9pL62PwaBSpRsmB8VSY%2BJSbMdR5oei5EsOVA0t2riLh2Vw3f%2BOHfg1JBXWIvEiJSA8henb%2Bi%2FtuW6Ft0HVfy9BFc%3D&product=confluence&product=jira)

Requirements:
- An Atlassian account with site administrator permissions.
- A target Atlassian site with both Jira and Confluence active.

Installation:
1. Open the installation link and sign in as a site administrator.
2. Select the target Atlassian site.
3. Ensure both Jira and Confluence are active. If Confluence is not active, activate it through the Atlassian app switcher before proceeding.
4. Install EXCEPTION LENS for both Jira and Confluence.
5. Review and approve the four requested read-only permissions.
6. Open a Jira issue and access the EXCEPTION LENS issue panel.

The app was successfully installed and functionally tested on a separate external Atlassian tenant.

### Judge Test Setup

For a deterministic demonstration, create the following fictional Confluence policy.

**Confluence page title:**
Customer Discount Policy

**Page content:**

```text
Customer Discount Policy

Purpose
This policy defines the standard discount limits and review requirements for customer discount exceptions.

Standard Discount Limit
The standard maximum customer discount is 20%.

Exception Requirements
Any discount request above 20% requires additional approval from an authorized reviewer.

Required Business Justification
The requester must provide a clear business reason for requesting a discount above the standard limit.

Approval Authority
Only an authorized reviewer may make the final decision on an exception request.

Evidence Requirements
The reviewer should verify the requested discount, business justification, applicable policy and any relevant supporting evidence before making a decision.
```
> [!WARNING]
> **Exact policy wording required**
>
> The current parser requires this sentence structure:
> `The standard maximum customer discount is 20%.`
>
> Only the numeric percentage may change. The surrounding wording must remain unchanged. Alternative wording may cause `CANNOT ASSESS`.

#### Sample Jira Test Issues

**Scenario 1 — Within Limit**

Summary:
EXCEPTION LENS TEST — Within Limit

Description:
Requested discount: 15%

Business justification: Strategic customer retention.

Expected assessment: `WITHIN LIMIT`

**Scenario 2 — Approval Required**

Summary:
EXCEPTION LENS TEST — Approval Required

Description:
Requested discount: 25%

Business justification: Strategic customer retention.

Expected assessment: `EXCEPTION APPROVAL REQUIRED`

#### Running the demonstration

1. Open either Jira issue.
2. Open the EXCEPTION LENS issue panel.
3. Review the Jira request context.
4. Check the retrieved Confluence policy and its threshold.
5. Review the assessment signal and supporting evidence.
6. Use Refresh analysis after changing the policy or issue information.

These are fictional demonstration records, not real customer or organizational policies.

### Developer Setup

This project uses Atlassian Forge.

A developer wishing to work with the source code needs:

- An Atlassian account with appropriate Forge development access.
- The Atlassian Forge CLI.
- A Forge development environment.
- Access to a Jira site and a Confluence site.
- Appropriate permissions to install and test a Forge app.

Basic local dependency installation:

```bash
npm install
```

Run the project lint script:

```bash
npm run lint
```

Run Forge manifest and app validation:

```bash
forge lint
```

Deployment and installation require a registered Forge app, an appropriately configured environment, and the relevant site permissions. The app ID and environment configuration must be handled according to the developer's own Forge setup.

Do not deploy or install this source into a production or judge environment without reviewing the configuration and obtaining the necessary authorization.

## Configuration and Evidence Requirements

The assessment depends on the information available in Jira and Confluence.

The current policy parser expects a recognizable policy threshold in this format:

`The standard maximum customer discount is 20%.`

> [!WARNING]
> **Do not change the sentence structure.** Only the numeric percentage may change.
>
> Testing has demonstrated threshold recognition at 20%, 35%, and 60% with the required sentence structure. Alternative wording, such as `The standard maximum discount is 35%.`, resulted in `CANNOT ASSESS`.
>
> Missing or ambiguous thresholds prevent a reliable assessment. The app blocks the assessment rather than guessing.

Business justification also depends on the expected input format. Incomplete or unrecognized request information may result in NEEDS REVIEW or EVIDENCE INCOMPLETE.

The sample scenarios use a fictional customer discount policy for demonstration purposes. It must not be treated as a real organization's policy.

## Known Limitations

The following limitations were identified during project verification:

1. **Tenant portability:** Public installation and end-to-end functionality were verified on a separate external Atlassian tenant. Broader tenant configurations have not been independently tested.
2. **Confluence indexing:** Newly updated Confluence content may not appear immediately in search results.
3. **Refresh behavior:** The panel supports manual refresh; automatic polling is not implemented.
4. **Search result limit:** Confluence search is limited to 10 results.
5. **Source error reporting:** Some Jira and Confluence API failures are represented by a generic combined source-failure finding.
6. **Parser restrictions:** Policy threshold extraction and business justification recognition depend on specific text patterns.
7. **Accessibility verification:** Formal WCAG contrast measurements remain outstanding.
8. **Screen-reader verification:** Dedicated screen-reader testing remains outstanding.
9. **Live policy failure scenario:** Missing/duplicate policy behavior has isolated runtime coverage, but not a dedicated live Jira/Confluence verification.
10. **Dependency vulnerabilities:** A production dependency audit of the original project (`npm audit --omit=dev`, December 2026) reported 16 findings: 9 high, 7 moderate, and 0 critical. Findings include vulnerabilities in transitive Forge/Atlassian dependencies and affected ProseMirror packages. These findings have not been fully remediated.
11. **Dependency lockfile consistency:** The original `package-lock.json` does not match the dependency versions declared in `package.json`. The installed `node_modules` dependency tree also differs from the lockfile. Dependency audit results should therefore be understood as a snapshot of the original project's dependency state, not as confirmation of the exact contents of the deployed bundle.
12. **Bundle verification:** The actual production bundle contents and the reachability of the reported vulnerable dependencies have not been independently verified.

These limitations should be considered when evaluating or deploying the application.

## Security and Privacy Considerations

- The app declares read-oriented Jira and Confluence scopes.
- No autonomous approval or rejection is performed.
- No external AI service is required for the described assessment logic.
- Developers must protect their own Atlassian credentials and Forge configuration.
- Never commit API tokens, passwords, private credentials, or environment secrets to the repository.

### Dependency Security Disclosure

The original project's dependency audit reported 16 production findings (9 high, 7 moderate, and 0 critical).

The dependency version mismatch includes:

- `@forge/bridge`: `7.5.1-next.6` declared in `package.json`, versus `7.5.0` in `package-lock.json`.
- `@forge/react`: `12.6.2-next.1` declared in `package.json`, versus `12.6.1` in `package-lock.json`.

The original installed dependency tree also differs from the lockfile and contains affected ProseMirror versions below the reported security fix threshold.

An isolated dependency remediation trial was performed in a separate test copy. Its production audit still reported 8 high-severity findings involving ProseMirror dependencies. Those test-copy changes were not applied to the original project.

The reported package vulnerabilities do not, by themselves, establish whether the affected code is included or reachable in the deployed Forge bundle. Bundle contents and reachability remain unverified.

No claim is made that EXCEPTION LENS is free of known vulnerabilities or independently security-certified.

## Project Status

- Forge production deployment: **2.1.0**
- Forge development deployment: **5.7.0** (latest verified development deployment).
- Production Jira and Confluence installations: verified.
- Public distribution: **Sharing with anyone**.
- External judge installation: verified on a separate Atlassian tenant.
- Cross-tenant functional verification: **7/7 checks passed** for the 15% within-limit scenario.
- Main assessment scenarios: live verified.
- Repository source cleanup: completed.
- Privacy policy: [Read PRIVACY.md](https://github.com/Muhammad-Shakeel123/exception-lens/blob/main/PRIVACY.md).
- Support: [GitHub Issues](https://github.com/Muhammad-Shakeel123/exception-lens/issues).

---

**EXCEPTION LENS — Context before commitment.**
## License

EXCEPTION LENS is licensed under the MIT License. See the [`LICENSE`](LICENSE) file for the license text and copyright notice.

The MIT license applies only to the original EXCEPTION LENS application code and project-authored documentation and configuration that the project maintainer has the rights to license, including project-specific modifications.

Third-party software, dependencies, libraries, assets, and other materials are not relicensed under this project's MIT license. They remain subject to their respective licenses and terms. In particular, Atlassian Forge platform components and SDK packages remain subject to their applicable Atlassian terms and licenses.

The Atlassian-hosted issue panel icon referenced in `manifest.yml` is an external Atlassian asset and is not claimed as an original EXCEPTION LENS asset or licensed under this project's MIT license.

The MIT license for this project does not grant rights to Atlassian trademarks, branding, platform services, or other third-party intellectual property.
