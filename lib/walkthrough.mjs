// A walkthrough's Markdown: its tutor instructions, introduction, concepts and check questions.
import { frontMatter, sections, slug } from "./render.mjs";

/** Extracts top-level `:::name` blocks (directives nest; fences are skipped) and returns their bodies and the rest. */
function block(text, name) {
	const lines = text.split("\n");
	const bodies = [];
	const rest = [];
	let fence = null;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const f = /^\s*(```+|~~~+)/.exec(line);
		if (f) {
			if (!fence) fence = f[1];
			else if (line.trim().startsWith(fence)) fence = null;
		}
		if (fence || !new RegExp(`^:::${name}(\\s|\\||$)`).test(line)) {
			rest.push(line);
			continue;
		}
		const body = [];
		let depth = 1;
		let inner = null;
		for (i++; i < lines.length; i++) {
			const l = lines[i];
			const g = /^\s*(```+|~~~+)/.exec(l);
			if (g) {
				if (!inner) inner = g[1];
				else if (l.trim().startsWith(inner)) inner = null;
			}
			if (!inner && /^:::\w/.test(l)) depth++;
			else if (!inner && /^:::\s*$/.test(l) && --depth === 0) break;
			body.push(l);
		}
		if (depth !== 0) throw new Error(`:::${name} is not closed`);
		bodies.push(body.join("\n"));
	}
	return { bodies, rest: rest.join("\n") };
}

function numbered(text) {
	const items = [];
	for (const line of text.split("\n")) {
		const m = /^\s*\d+[.)]\s+(.*)$/.exec(line);
		if (m) items.push(m[1]);
		else if (line.trim() && items.length) items[items.length - 1] += ` ${line.trim()}`;
	}
	return items;
}

function checks(body) {
	const [questions, answers = ""] = body.split(/^\+\+\+\s*answers\s*$/im);
	const q = numbered(questions);
	const a = numbered(answers);
	return q.map((question, i) => ({ question, answer: a[i] ?? "" }));
}

/** A walkthrough's parts: its tutor instructions, its introduction and its concepts with their check questions. */
export function parseWalkthrough(source) {
	const { meta, body } = frontMatter(source);
	const tutor = block(body, "tutor");
	const intro = block(tutor.rest, "intro");
	const firstHeading = intro.rest.search(/^#\s/m);
	if (firstHeading < 0) throw new Error("a walkthrough needs at least one concept (# heading)");
	if (intro.rest.slice(0, firstHeading).trim()) throw new Error("content before the first concept other than :::tutor and :::intro");
	let part;
	const concepts = sections(intro.rest.slice(firstHeading)).map((s) => {
		const { bodies, rest } = block(s.text, "check");
		part = s.part ?? part;
		return { id: s.id ?? slug(s.title), title: s.title, part, notes: rest.trim(), checks: bodies.flatMap(checks) };
	});
	return { meta, tutor: tutor.bodies.join("\n\n"), intro: intro.bodies.join("\n\n"), concepts };
}
