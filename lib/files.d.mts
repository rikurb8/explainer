import type { Format } from "./explainer.mjs";
export const RENDERED_FILE: RegExp;
export function renders(format: Format): boolean;
export function renderedPath(folder: string, name: string): string;
export function renderedFiles(folder: string, format: Format): Promise<{ name: string; bytes: number }[]>;
export function renderFiles(render: {
	cli: string;
	format: Format;
	markdown: string;
	folder: string;
	signal?: AbortSignal | undefined;
	line?: (text: string) => void;
}): Promise<string>;
