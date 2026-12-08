export const PUBLIC_CONTACTS = {
  supportEmail: "brian@table-us.com",
  privacyEmail: "privacy@table-us.com",
} as const;

export const PUBLIC_POLICY_LINKS = {
  googleMapsPlatformTerms: "https://cloud.google.com/maps-platform/terms",
  googlePrivacyPolicy: "https://policies.google.com/privacy",
} as const;

/**
 * Public, non-secret trust anchors for hosted clients. Hosted web builds must
 * match their environment's set exactly. There is only production for now; a
 * staging entry can come back when TableUs needs one (docs/deploy.md).
 */
export const HOSTED_ENVIRONMENTS = {
  production: {
    webOrigin: "https://www.table-us.com",
    linkHost: "links.table-us.com",
    apiOrigin: "https://api.table-us.com",
    supabaseOrigin: "https://mrwdhdeubdiiydmmvlda.supabase.co",
  },
} as const;

export type HostedEnvironment = keyof typeof HOSTED_ENVIRONMENTS;

export function hostedEnvironment(value: string | undefined): HostedEnvironment {
  if (value === "production") return value;
  throw new Error("TABLEUS_DEPLOY_ENV must be production");
}

export const PUBLIC_RUNTIME_POLICY = {
  easProjectId: "0601c3b9-0082-454c-b636-45a1fe377f7b",
  linkHost: HOSTED_ENVIRONMENTS.production.linkHost,
} as const;

export function requireExactHttpsOrigin(
  value: string,
  expected: string,
  label: string,
): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} must be the approved HTTPS origin`);
  }
  if (
    parsed.protocol !== "https:"
    || parsed.username
    || parsed.password
    || parsed.port
    || parsed.pathname !== "/"
    || parsed.search
    || parsed.hash
    || parsed.origin !== expected
  ) {
    throw new Error(`${label} must equal the approved HTTPS origin`);
  }
  return parsed.origin;
}

export const BETA_NOTICE_EFFECTIVE_DATE = "August 26, 2026";

export function mailto(email: string): string {
  return `mailto:${email}`;
}
