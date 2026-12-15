export type OtsLines = Map<string, number[]>;

// Form 2210 prints its installment columns and line 19 without an equals sign.
const amount = '([+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
const assignment = new RegExp(`^\\s*([A-Za-z]\\w*\\d\\w*)\\s*=\\s*${amount}(?=\\s|$)`);
const installment = new RegExp(`^\\s*(SecA_\\d+[a-d]|L19)\\s+${amount}(?=\\s|$)`);

export function parseOts(output: string): OtsLines {
  const lines: OtsLines = new Map();
  for (const row of output.split(/\r?\n/)) {
    const match = assignment.exec(row) ?? installment.exec(row);
    if (!match) continue;
    const [, label, raw] = match;
    const value = Number(raw.replaceAll(',', ''));
    if (!Number.isFinite(value)) throw new Error(`Invalid OTS amount for ${label}: ${raw}`);
    const values = lines.get(label);
    if (values) values.push(value);
    else lines.set(label, [value]);
  }
  return lines;
}

export function otsValue(lines: OtsLines, line: string, omittedValue?: number): number {
  const values = lines.get(line);
  if (!values) {
    if (omittedValue !== undefined) return omittedValue;
    throw new Error(`OTS output is missing ${line}`);
  }
  if (values.some((value) => value !== values[0])) {
    throw new Error(`OTS output has conflicting values for ${line}: ${values.join(', ')}`);
  }
  return values[0];
}
