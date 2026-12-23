export type ParsedConcept = { id: string; title: string; part?: string; notes: string; checks: { question: string; answer: string }[] };
export function parseWalkthrough(source: string): {
	meta: Record<string, string | string[]>;
	tutor: string;
	intro: string;
	concepts: ParsedConcept[];
};
