import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Link,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  ProgressBar,
  SectionMessage,
  Stack,
  Text,
} from "@forge/react";
import { requestJira, requestConfluence, view } from "@forge/bridge";

/* -------------------- TEXT AND SOURCE HELPERS -------------------- */

const getPlainText = (node) => {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(getPlainText).join("");
  if (node.type === "text") return node.text || "";

  const content = getPlainText(node.content);

  return node.type === "paragraph" || node.type === "heading"
    ? `${content}\n`
    : content;
};

const storageToText = (html = "") =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/(p|h[1-6]|li|tr|div)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/'|&apos;/gi, "'")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const getSourceUrl = (path) => {
  if (!path) return null;

  const tenantPath = path.replace(/^https?:\/\/[^/]+/i, "");

  if (tenantPath.startsWith("/wiki/")) return tenantPath;
  if (tenantPath.startsWith("/")) return `/wiki${tenantPath}`;

  return null;
};

/* -------------------- EVIDENCE EXTRACTION -------------------- */

const extractPolicyThreshold = (policyText = "") => {
  const matches = [
    ...policyText.matchAll(
      /standard maximum customer discount is\s*(\d+(?:\.\d+)?)\s*%/gi,
    ),
  ];

  const values = [...new Set(matches.map((match) => Number(match[1])))];

  if (!values.length) return { status: "missing", value: null };
  if (values.length > 1) return { status: "ambiguous", value: null };

  return { status: "found", value: values[0] };
};

const extractRequestedDiscount = (description = "") => {
  const pattern =
    /(?:requested\s+discount|discount\s+requested|requested\s+discount\s+percentage)\s*(?:is|of|:|=)?\s*([+-]?\d+(?:\.\d+)?)\s*%/gi;

  const values = [
    ...new Set(
      [...description.matchAll(pattern)].map((match) => Number(match[1])),
    ),
  ];

  if (values.length === 1) return { status: "found", value: values[0] };
  if (values.length > 1) return { status: "ambiguous", value: null };

  return { status: "missing", value: null };
};

const extractBusinessJustification = (description = "") => {
  const match = description.match(
    /(?:business\s+justification|business\s+reason|reason\s+for\s+discount)\s*:\s*([^\n]+)/i,
  );

  const value = match?.[1]?.trim();

  return value
    ? { status: "provided", value }
    : { status: "missing", value: null };
};

/* -------------------- ASSESSMENT LOGIC -------------------- */

const analyzeException = (issue, policy) => {
  if (!policy) {
    return {
      status: "cannot_assess",
      findings: ["Confluence policy is unavailable."],
      missingEvidence: [],
    };
  }

  const threshold = extractPolicyThreshold(policy.content);

  if (threshold.status !== "found") {
    return {
      status: "cannot_assess",
      findings: ["A unique policy discount threshold could not be verified."],
      missingEvidence: ["Verified policy threshold"],
    };
  }

  const discount = extractRequestedDiscount(issue?.description || "");
  const justification = extractBusinessJustification(
    issue?.description || "",
  );

  if (discount.status !== "found") {
    return {
      status: "needs_review",
      findings: [
        discount.status === "ambiguous"
          ? "Multiple possible discount percentages were found."
          : "Requested discount percentage was not provided.",
      ],
      missingEvidence: ["Unambiguous requested discount percentage"],
    };
  }

  if (discount.value < 0 || discount.value > 100) {
    return {
      status: "needs_review",
      findings: [
        "Requested discount percentage is outside the valid 0-100% range.",
      ],
      missingEvidence: ["Verified requested discount percentage"],
    };
  }

  if (discount.value <= threshold.value) {
    return {
      status: "within_limit",
      discount: discount.value,
      threshold: threshold.value,
      justification: justification.value,
      findings: [
        `Requested discount of ${discount.value}% is within the standard ${threshold.value}% limit.`,
        "Reviewer must still verify applicable supporting evidence.",
      ],
      missingEvidence: [],
    };
  }

  const missingEvidence =
    justification.status === "missing"
      ? ["Clear business justification"]
      : [];

  return {
    status: missingEvidence.length
      ? "incomplete_evidence"
      : "exception_approval_required",
    discount: discount.value,
    threshold: threshold.value,
    justification: justification.value,
    findings: [
      `Requested discount of ${discount.value}% exceeds the standard ${threshold.value}% limit.`,
      "Additional approval from an authorized reviewer is required.",
    ],
    missingEvidence,
  };
};

/* -------------------- PRESENTATION -------------------- */

const PRESENTATION = {
  within_limit: {
    label: "WITHIN LIMIT",
    appearance: "success",
    title: "Inside the standard policy boundary",
    description:
      "The requested discount is within the verified standard limit. Supporting evidence still requires human verification.",
    message: "The extracted request is within the standard threshold.",
    tone: "success",
    eyebrow: "POLICY ALIGNMENT",
  },
  exception_approval_required: {
    label: "APPROVAL REQUIRED",
    appearance: "warning",
    title: "An exception requires authorization",
    description:
      "The request exceeds the standard policy limit. An authorized reviewer must make the final decision.",
    message: "The request crosses the standard policy boundary.",
    tone: "warning",
    eyebrow: "EXCEPTION DETECTED",
  },
  incomplete_evidence: {
    label: "EVIDENCE INCOMPLETE",
    appearance: "warning",
    title: "The exception case is not fully evidenced",
    description:
      "The request exceeds the standard policy limit, but a clear business justification was not provided.",
    message: "A required evidence element is missing.",
    tone: "warning",
    eyebrow: "EVIDENCE GAP",
  },
  needs_review: {
    label: "NEEDS REVIEW",
    appearance: "warning",
    title: "The request cannot be interpreted reliably",
    description:
      "The request does not contain enough unambiguous or valid information for a reliable assessment.",
    message: "Resolve the input ambiguity before relying on an assessment.",
    tone: "warning",
    eyebrow: "INPUT VALIDATION",
  },
  cannot_assess: {
    label: "CANNOT ASSESS",
    appearance: "danger",
    title: "Evidence verification is blocked",
    description:
      "Required Jira or Confluence evidence could not be reliably verified. Do not rely on an incomplete assessment.",
    message:
      "The assessment is blocked because a required source is unavailable or unverifiable.",
    tone: "danger",
    eyebrow: "ASSESSMENT BLOCKED",
  },
};

/* -------------------- REUSABLE COMPACT COMPONENTS -------------------- */

const SectionLabel = ({ index, children }) => (
  <Inline alignBlock="center" space="space.100">
    <Box padding="space.025">
      <Text color="color.text.subtle" size="small" weight="bold">
        {index}
      </Text>
    </Box>
    <Box padding="space.025">
      <Text color="color.text.subtle" size="small" weight="bold">
        {children}
      </Text>
    </Box>
  </Inline>
);

const DataField = ({ label, value }) => (
  <Stack space="space.025">
    <Text color="color.text.subtle" size="small">
      {label}
    </Text>
    <Text weight="semibold">{value || "Not available"}</Text>
  </Stack>
);

const Metric = ({ label, value, detail }) => (
  <Box
    backgroundColor="elevation.surface.raised"
    padding="space.100"
  >
    <Stack space="space.025">
      <Text color="color.text.subtle" size="small">
        {label}
      </Text>
      <Heading size="large">{value}</Heading>
      {detail ? (
        <Text color="color.text.subtle" size="small">
          {detail}
        </Text>
      ) : null}
    </Stack>
  </Box>
);

/* -------------------- MAIN APPLICATION -------------------- */

const App = () => {
  const [issue, setIssue] = useState(null);
  const [issueLoading, setIssueLoading] = useState(true);
  const [issueError, setIssueError] = useState(null);

  const [policy, setPolicy] = useState(null);
  const [policyLoading, setPolicyLoading] = useState(true);
  const [policyError, setPolicyError] = useState(null);
  const [policyNotFound, setPolicyNotFound] = useState(false);
  const [multiplePolicies, setMultiplePolicies] = useState(false);

  const [analysis, setAnalysis] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);

  const handleRefresh = () => {
    setIssue(null);
    setIssueError(null);
    setIssueLoading(true);

    setPolicy(null);
    setPolicyError(null);
    setPolicyNotFound(false);
    setMultiplePolicies(false);
    setPolicyLoading(true);

    setAnalysis(null);
    setPolicyModalOpen(false);
    setRefreshKey((current) => current + 1);
  };

  /* -------------------- LOAD JIRA AND CONFLUENCE -------------------- */

  useEffect(() => {
    let isMounted = true;

    const loadIssue = async () => {
      try {
        const context = await view.getContext();
        const issueKey = context?.extension?.issue?.key;

        if (!issueKey) {
          throw new Error("Current Jira issue context is unavailable.");
        }

        const response = await requestJira(
          `/rest/api/3/issue/${encodeURIComponent(issueKey)}?fields=summary,description,status,issuetype,reporter,assignee,labels`,
        );

        if (!response.ok) {
          throw new Error(`Jira API request failed (${response.status}).`);
        }

        const result = await response.json();

        if (isMounted) {
          setIssue({
            key: result.key,
            summary: result.fields?.summary,
            description: getPlainText(result.fields?.description).trim(),
            status: result.fields?.status?.name,
            issueType: result.fields?.issuetype?.name,
            reporter: result.fields?.reporter?.displayName,
            assignee: result.fields?.assignee?.displayName,
            labels: result.fields?.labels || [],
          });
        }
      } catch (err) {
        if (isMounted) {
          setIssueError(
            err?.message || "Unable to load Jira issue data.",
          );
        }
      } finally {
        if (isMounted) setIssueLoading(false);
      }
    };

    const loadPolicy = async () => {
      try {
        const cql = 'type=page AND title="Customer Discount Policy"';

        const searchResponse = await requestConfluence(
          `/wiki/rest/api/search?cql=${encodeURIComponent(cql)}&limit=10`,
          { headers: { Accept: "application/json" } },
        );

        if (!searchResponse.ok) {
          throw new Error(
            `Confluence search failed (${searchResponse.status}).`,
          );
        }

        const searchData = await searchResponse.json();

        const matches = (searchData.results || []).filter((item) => {
          const title = item.title || item.content?.title;
          return title === "Customer Discount Policy";
        });

        if (!isMounted) return;

        if (!matches.length) {
          setPolicyNotFound(true);
          return;
        }

        if (matches.length > 1) {
          setMultiplePolicies(true);
          return;
        }

        const match = matches[0];
        const pageId = match.content?.id || match.id;

        if (!pageId) {
          throw new Error(
            "The matching policy page did not provide a page ID.",
          );
        }

        const pageResponse = await requestConfluence(
          `/wiki/api/v2/pages/${encodeURIComponent(pageId)}?body-format=storage`,
          { headers: { Accept: "application/json" } },
        );

        if (!pageResponse.ok) {
          throw new Error(
            `Confluence page retrieval failed (${pageResponse.status}).`,
          );
        }

        const page = await pageResponse.json();
        const content = storageToText(page.body?.storage?.value || "");
        const sourceUrl = getSourceUrl(page._links?.webui || match.url);

        if (isMounted) {
          setPolicy({
            title: page.title || match.title,
            content,
            sourceUrl,
            version: page.version?.number || null,
          });
        }
      } catch (err) {
        if (isMounted) {
          setPolicyError(
            err?.message || "Unable to retrieve Confluence policy.",
          );
        }
      } finally {
        if (isMounted) setPolicyLoading(false);
      }
    };

    loadIssue();
    loadPolicy();

    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  /* -------------------- BUILD ASSESSMENT -------------------- */

  useEffect(() => {
    if (issueLoading || policyLoading) return;

    if (issueError || policyError || policyNotFound || multiplePolicies) {
      setAnalysis({
        status: "cannot_assess",
        findings: [
          "Required Jira or Confluence evidence could not be reliably loaded.",
        ],
        missingEvidence: [],
      });
      return;
    }

    if (!issue || !policy) return;

    setAnalysis(analyzeException(issue, policy));
  }, [
    issue,
    policy,
    issueLoading,
    policyLoading,
    issueError,
    policyError,
    policyNotFound,
    multiplePolicies,
  ]);

  const presentation = analysis
    ? PRESENTATION[analysis.status] || PRESENTATION.cannot_assess
    : null;

  const policyLines = policy?.content
    ? policy.content
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  const policyThreshold = policy
    ? extractPolicyThreshold(policy.content)
    : { status: "missing", value: null };

  const justificationStatus = issue
    ? extractBusinessJustification(issue.description || "").status
    : "missing";

  const isLoading = issueLoading || policyLoading;

  const hasSourceProblem = Boolean(
    issueError || policyError || policyNotFound || multiplePolicies,
  );

  /* -------------------- UI -------------------- */

  return (
    <Stack space="space.050">
      {/* PRODUCT HEADER */}

      <Box
        backgroundColor="color.background.brand.boldest"
        padding="space.150"
      >
        <Inline alignBlock="center" shouldWrap spread="space-between">
          <Inline alignBlock="center" space="space.100">
            <Box
              backgroundColor="color.background.neutral"
              padding="space.050"
            >
              <Heading size="medium" color="color.text">
                EL
              </Heading>
            </Box>

            <Stack space="space.025">
              <Heading size="large" color="color.text.inverse">
                EXCEPTION LENS
              </Heading>
              <Text color="color.text.inverse" size="small">
                CONTEXT BEFORE COMMITMENT
              </Text>
            </Stack>
          </Inline>

          <Inline alignBlock="center" shouldWrap space="space.100">
            <Lozenge appearance="information">
              DECISION INTELLIGENCE
            </Lozenge>

            <Button
              appearance="primary"
              spacing="compact"
              isDisabled={isLoading}
              onClick={handleRefresh}
            >
              {isLoading ? "Refreshing…" : "Refresh"}
            </Button>
          </Inline>
        </Inline>
      </Box>

      {/* 01 — REQUEST OVERVIEW */}

      <Stack space="space.050">
        <SectionLabel index="01">REQUEST OVERVIEW</SectionLabel>

        {issueLoading && (
          <SectionMessage
            appearance="information"
            title="Loading Jira request"
          >
            <Text>Retrieving the current issue context.</Text>
          </SectionMessage>
        )}

        {issueError && (
          <SectionMessage
            appearance="error"
            title="Jira context unavailable"
          >
            <Text>{issueError}</Text>
          </SectionMessage>
        )}

        {issue && (
          <Box
            backgroundColor="elevation.surface.raised"
            padding="space.100"
          >
            <Stack space="space.100">
              <Inline alignBlock="center" shouldWrap spread="space-between">
                <Heading size="medium">
                  {issue.summary || "Untitled request"}
                </Heading>

                {issue.issueType && (
                  <Lozenge appearance="neutral">
                    {issue.issueType}
                  </Lozenge>
                )}
              </Inline>

              <Inline alignBlock="center" shouldWrap space="space.200">
                <DataField label="ISSUE KEY" value={issue.key} />
                <DataField label="STATUS" value={issue.status} />
                <DataField label="REQUESTED BY" value={issue.reporter} />
                <DataField
                  label="JUSTIFICATION"
                  value={
                    justificationStatus === "provided"
                      ? "Provided"
                      : "Missing"
                  }
                />
              </Inline>

              <Inline alignBlock="center" shouldWrap space="space.100">
                <Box padding="space.025">
                  <Text color="color.text.subtle" size="small">
                    ASSIGNEE: {issue.assignee || "Unassigned"}
                  </Text>
                </Box>

                <Box padding="space.025">
                  <Text color="color.text.subtle" size="small">
                    LABELS:
                  </Text>
                </Box>

                {issue.labels.length ? (
                  issue.labels.map((label) => (
                    <Box key={label} padding="space.025">
                      <Lozenge appearance="neutral">
                        {label}
                      </Lozenge>
                    </Box>
                  ))
                ) : (
                  <Box padding="space.025">
                    <Text color="color.text.subtle" size="small">
                      None recorded
                    </Text>
                  </Box>
                )}
              </Inline>

              <Box
                backgroundColor="elevation.surface.sunken"
                padding="space.100"
              >
                <Stack space="space.025">
                  <Text
                    color="color.text.subtle"
                    size="small"
                    weight="bold"
                  >
                    REQUEST DESCRIPTION
                  </Text>

                  <Text>
                    {issue.description || "No description provided."}
                  </Text>
                </Stack>
              </Box>
            </Stack>
          </Box>
        )}
      </Stack>

      {/* 02 — DECISION INTELLIGENCE */}

      <Stack space="space.050">
        <SectionLabel index="02">DECISION INTELLIGENCE</SectionLabel>

        {isLoading && (
          <SectionMessage
            appearance="information"
            title="Building assessment"
          >
            <Text>Jira and Confluence evidence is being retrieved.</Text>
          </SectionMessage>
        )}

        {!isLoading && !analysis && (
          <SectionMessage
            appearance="information"
            title="Preparing assessment"
          >
            <Text>
              The assessment will appear when source retrieval is complete.
            </Text>
          </SectionMessage>
        )}

        {analysis && presentation && (
          <Box
            backgroundColor={
              presentation.tone === "success"
                ? "color.background.success"
                : presentation.tone === "warning"
                  ? "color.background.warning"
                  : "color.background.danger"
            }
            padding="space.100"
          >
            <Stack space="space.100">
              <Inline alignBlock="center" shouldWrap spread="space-between">
                <Text
                  color="color.text.subtle"
                  size="small"
                  weight="bold"
                >
                  {presentation.eyebrow}
                </Text>

                <Lozenge appearance={presentation.appearance} isBold>
                  {presentation.label}
                </Lozenge>
              </Inline>

              <Heading size="large">{presentation.title}</Heading>

              <Text>{presentation.description}</Text>

              {analysis.discount !== undefined &&
              analysis.threshold !== undefined ? (
                <Stack space="space.050">
                  <Inline
                    alignBlock="stretch"
                    shouldWrap={false}
                    space="space.100"
                  >
                    <Metric
                      label="REQUESTED DISCOUNT"
                      value={`${analysis.discount}%`}
                    />

                    <Metric
                      label="STANDARD LIMIT"
                      value={`${analysis.threshold}%`}
                    />

                    <Metric
                      label="VARIANCE"
                      value={
                        analysis.discount === analysis.threshold
                          ? "0"
                          : `${
                              analysis.discount > analysis.threshold
                                ? "+"
                                : "−"
                            }${Math.abs(
                              analysis.discount - analysis.threshold,
                            )
                              .toFixed(2)
                              .replace(/\.?0+$/, "")}`
                      }
                      detail="Percentage points"
                    />
                  </Inline>

                  <Box
                    backgroundColor="elevation.surface.raised"
                    padding="space.100"
                  >
                    <Stack space="space.050">
                      <Inline alignBlock="center" spread="space-between">
                        <Text
                          color="color.text.subtle"
                          size="small"
                          weight="bold"
                        >
                          POLICY LIMIT
                        </Text>
                        <Text weight="semibold">
                          {analysis.threshold}%
                        </Text>
                      </Inline>

                      <ProgressBar
                        ariaLabel={`Policy limit ${analysis.threshold} percent`}
                        value={analysis.threshold / 100}
                        appearance="success"
                      />

                      <Inline alignBlock="center" spread="space-between">
                        <Text
                          color="color.text.subtle"
                          size="small"
                          weight="bold"
                        >
                          REQUESTED DISCOUNT
                        </Text>
                        <Text weight="semibold">
                          {analysis.discount}%
                        </Text>
                      </Inline>

                      <ProgressBar
                        ariaLabel={`Requested discount ${analysis.discount} percent`}
                        value={analysis.discount / 100}
                        appearance={
                          analysis.discount > analysis.threshold
                            ? "default"
                            : "success"
                        }
                      />
                    </Stack>
                  </Box>
                </Stack>
              ) : (
                <Box
                  backgroundColor="elevation.surface.raised"
                  padding="space.100"
                >
                  <Text weight="semibold">{presentation.message}</Text>
                </Box>
              )}

              {analysis.justification && (
                <Box
                  backgroundColor="elevation.surface.raised"
                  padding="space.100"
                >
                  <Stack space="space.025">
                    <Text
                      color="color.text.subtle"
                      size="small"
                      weight="bold"
                    >
                      BUSINESS JUSTIFICATION
                    </Text>
                    <Text>{analysis.justification}</Text>
                  </Stack>
                </Box>
              )}
            </Stack>
          </Box>
        )}
      </Stack>

      {/* 03 — POLICY EVIDENCE */}

      <Stack space="space.050">
        <SectionLabel index="03">POLICY EVIDENCE</SectionLabel>

        {policyLoading && (
          <SectionMessage
            appearance="information"
            title="Searching Confluence"
          >
            <Text>Retrieving the matching customer discount policy.</Text>
          </SectionMessage>
        )}

        {policyError && (
          <SectionMessage
            appearance="error"
            title="Policy source unavailable"
          >
            <Text>{policyError}</Text>
          </SectionMessage>
        )}

        {policyNotFound && (
          <SectionMessage
            appearance="warning"
            title="Policy not found"
          >
            <Text>No matching Customer Discount Policy was found.</Text>
          </SectionMessage>
        )}

        {multiplePolicies && (
          <SectionMessage
            appearance="warning"
            title="Policy selection is ambiguous"
          >
            <Text>
              Multiple matching policy pages were found. Assessment is
              blocked until the correct source is identified.
            </Text>
          </SectionMessage>
        )}

        {policy && (
          <Box
            backgroundColor="elevation.surface.raised"
            padding="space.100"
          >
            <Stack space="space.100">
              <Inline alignBlock="center" shouldWrap spread="space-between">
                <Stack space="space.025">
                  <Text
                    color="color.text.subtle"
                    size="small"
                    weight="bold"
                  >
                    CONFLUENCE SOURCE
                  </Text>

                  <Heading size="medium">{policy.title}</Heading>
                </Stack>

                <Lozenge appearance="success">RETRIEVED</Lozenge>
              </Inline>

              <Inline alignBlock="center" shouldWrap space="space.150">
                {policy.version && (
                  <Text color="color.text.subtle" size="small">
                    Version {policy.version}
                  </Text>
                )}

                {policy.sourceUrl && (
                  <Link href={policy.sourceUrl} openNewTab>
                    Open source page
                  </Link>
                )}
              </Inline>

              <Box
                backgroundColor="elevation.surface.sunken"
                padding="space.100"
              >
                <Inline alignBlock="center" shouldWrap spread="space-between">
                  <Stack space="space.025">
                    <Text
                      color="color.text.subtle"
                      size="small"
                      weight="bold"
                    >
                      VERIFIED POLICY RULE
                    </Text>

                    {policyThreshold.status === "found" ? (
                      <Heading size="medium">
                        Maximum discount: {policyThreshold.value}%
                      </Heading>
                    ) : (
                      <Text
                        color="color.text.subtle"
                        weight="semibold"
                      >
                        Policy threshold could not be uniquely verified.
                      </Text>
                    )}
                  </Stack>

                  <Button
                    appearance="primary"
                    spacing="compact"
                    isDisabled={!policyLines.length}
                    onClick={() => setPolicyModalOpen(true)}
                  >
                    View full policy
                  </Button>
                </Inline>
              </Box>
            </Stack>
          </Box>
        )}
      </Stack>

      {/* 04 — REVIEW FINDINGS */}

      {analysis && (
        <Stack space="space.050">
          <SectionLabel index="04">REVIEW FINDINGS</SectionLabel>

          <Box
            backgroundColor="elevation.surface.raised"
            padding="space.100"
          >
            <Stack space="space.050">
              {analysis.findings.map((finding, index) => (
                <Inline
                  key={index}
                  alignBlock="center"
                  space="space.100"
                >
                  <Box padding="space.025">
                    <Text color="color.text.subtle" weight="bold">
                      0{index + 1}
                    </Text>
                  </Box>

                  <Box padding="space.025">
                    <Text>{finding}</Text>
                  </Box>
                </Inline>
              ))}

              {analysis.missingEvidence.length > 0 && (
                <SectionMessage
                  appearance="warning"
                  title="Evidence still required"
                >
                  <Stack space="space.025">
                    {analysis.missingEvidence.map((item, index) => (
                      <Text key={index}>• {item}</Text>
                    ))}
                  </Stack>
                </SectionMessage>
              )}

              {hasSourceProblem && (
                <SectionMessage
                  appearance="error"
                  title="Source verification issue"
                >
                  <Text>
                    A required source could not be loaded or uniquely
                    identified. Treat this assessment as blocked.
                  </Text>
                </SectionMessage>
              )}
            </Stack>
          </Box>
        </Stack>
      )}

      {/* HUMAN DECISION FOOTER */}

      <Box
        backgroundColor="color.background.brand.boldest"
        padding="space.100"
      >
        <Stack space="space.050">
          <Inline alignBlock="center" shouldWrap space="space.100">
            <Heading size="medium" color="color.text.inverse">
              Human decision. Always.
            </Heading>

            <Lozenge appearance="information">
              HUMAN IN THE LOOP
            </Lozenge>
          </Inline>

          <Text color="color.text.inverse">
            EXCEPTION LENS provides an evidence-based assessment to support
            review. It does not approve or reject requests.
          </Text>

          <Text color="color.text.inverse" weight="semibold">
            An authorized reviewer must verify the original request, policy,
            supporting evidence and approval authority before deciding.
          </Text>
        </Stack>
      </Box>

      {/* COMPACT DISCLOSURE */}

      <Box padding="space.100">
        <Inline alignBlock="center" shouldWrap spread="space-between">
          <Text color="color.text.subtle" size="small">
            READ-ONLY EVIDENCE / JIRA + CONFLUENCE
          </Text>

          <Text color="color.text.subtle" size="small">
            ASSESSMENT IS INFORMATIONAL
          </Text>
        </Inline>
      </Box>

      {/* FULL POLICY MODAL */}

      <ModalTransition>
        {policyModalOpen && (
          <Modal
            onClose={() => setPolicyModalOpen(false)}
            width="large"
          >
            <ModalHeader>
              <ModalTitle>
                {policy?.title || "Customer Discount Policy"}
              </ModalTitle>
            </ModalHeader>

            <ModalBody>
              <Stack space="space.100">
                <Inline alignBlock="center" shouldWrap spread="space-between">
                  <Text color="color.text.subtle" size="small">
                    FULL EXTRACTED POLICY CONTENT
                  </Text>

                  {policy?.version && (
                    <Lozenge appearance="neutral">
                      Version {policy.version}
                    </Lozenge>
                  )}
                </Inline>

                {policyLines.length ? (
                  policyLines.map((line, index) => (
                    <Text key={`${index}-${line}`}>{line}</Text>
                  ))
                ) : (
                  <Text color="color.text.subtle">
                    Policy page has no readable content.
                  </Text>
                )}

                {policy?.sourceUrl && (
                  <Link href={policy.sourceUrl} openNewTab>
                    Open original Confluence page
                  </Link>
                )}
              </Stack>
            </ModalBody>

            <ModalFooter>
              <Button
                appearance="primary"
                onClick={() => setPolicyModalOpen(false)}
              >
                Close policy
              </Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);