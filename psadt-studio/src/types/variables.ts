export interface PackageVariable {
  id: string;
  /** Token name used in arguments as {Name}, e.g. "LicenseKey". */
  name: string;
  value: string;
  secret: boolean;
  description: string;
}

export function createVariable(partial?: Partial<PackageVariable>): PackageVariable {
  return {
    id: crypto.randomUUID(),
    name: partial?.name ?? "",
    value: partial?.value ?? "",
    secret: partial?.secret ?? false,
    description: partial?.description ?? "",
  };
}

const TOKEN_RE = /\{([A-Za-z0-9_]+)\}/g;

/** Replace {Token} occurrences with variable values. */
export function resolveVariables(
  text: string,
  variables: PackageVariable[],
): string {
  if (!text) return text;
  return text.replace(TOKEN_RE, (match, name: string) => {
    const v = variables.find((x) => x.name.toLowerCase() === name.toLowerCase());
    return v ? v.value : match;
  });
}

/** Same as resolveVariables, but secret values are masked for display. */
export function resolveVariablesMasked(
  text: string,
  variables: PackageVariable[],
): string {
  if (!text) return text;
  return text.replace(TOKEN_RE, (match, name: string) => {
    const v = variables.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!v) return match;
    return v.secret ? "********" : v.value;
  });
}

/** List token names referenced in a string. */
export function referencedTokens(text: string): string[] {
  const found = new Set<string>();
  let m: RegExpExecArray | null;
  const re = new RegExp(TOKEN_RE);
  while ((m = re.exec(text)) !== null) {
    found.add(m[1]);
  }
  return [...found];
}
