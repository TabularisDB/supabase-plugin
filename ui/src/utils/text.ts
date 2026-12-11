export interface TextSegment {
    text: string;
    code: boolean;
}

/** Splits linter text such as "Table `public.orders` has…" into plain and code segments. */
export function codeSegments(value: string): TextSegment[] {
    const parts = value.split('`');
    // An unmatched backtick is shown as text instead of opening a code span.
    if (parts.length % 2 === 0) return [{text: value, code: false}];
    return parts
        .map((text, index) => ({text, code: index % 2 === 1}))
        .filter((segment) => segment.text !== '');
}
