export type Format = "book" | "onepager" | "walkthrough" | "video";
export type Styles = { readonly book: string; readonly onepager: string };
export type Concept = { id: string; title: string; part?: string };
export type Built = { format: Format; title: string | undefined; html: string; notes: string[]; concepts: Concept[] };
export const FORMATS: readonly Format[];
export function formatOf(markdown: string): Format;
export function titleOf(markdown: string): string | undefined;
export function buildExplainer(source: string, styles: Styles, options?: { anyVoice?: boolean }): Built;
export function fitted(html: string): string;
export function lessonPage(markdown: string, lesson: number, styles: Styles): string;
export function outlineOf(markdown: string): {
	title: string;
	tutor: string;
	intro: string;
	truth?: string;
	sources: string[];
	concepts: { id: string; title: string; part?: string; notes: string; checks: { question: string; answer: string }[] }[];
};
export function applyEdits(markdown: string, edits: readonly { old: string; new: string }[]): string;
