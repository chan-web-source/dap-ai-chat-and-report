export function textIndent(text: string, indent: number): string {
  const spaces = ' '.repeat(indent)
  return text
    .split('\n')
    .map((line) => spaces + line)
    .join('\n')
}

export function singleLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}
