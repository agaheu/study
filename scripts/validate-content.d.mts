export const COLLECTIONS: Record<string, string>;
export function parseFrontmatter(text: string): { data: unknown; body: string };
export function validateContent(root?: string): { errors: string[]; counts: Record<string, number> };
