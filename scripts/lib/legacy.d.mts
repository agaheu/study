export function readLegacy(path?: string | URL): { html: string; script: string };
export function getConst(script: string, name: string): unknown;
export function getFunctionSource(script: string, name: string): string;
export function decodeEntities(s: string): string;
export function htmlToMd(s: string): string;
