// What the library's server answers (../../library/server.mjs), kept fresh while the page is looked at.
import { useEffect, useState } from "react";

export type Format = "book" | "onepager" | "walkthrough" | "video";

export type Row = { readonly id: string; readonly title: string; readonly format?: Format; readonly version: number; readonly changed: string; readonly problem?: string; readonly picture?: string };
export type LibraryData = { readonly folder: string; readonly runs: boolean; readonly explainers: readonly Row[] };

export type Beat = { readonly id: string; readonly title: string; readonly narration: string; readonly status: string; readonly start?: number; readonly seconds?: number; readonly hold?: number; readonly frame?: string };
export type Step = { readonly tool: string; readonly stage: string; readonly beat?: number; readonly command: string; readonly status: "done" | "failed" | "unfinished"; readonly ms?: number; readonly error?: string };
export type Run = {
	readonly title: string;
	readonly status: string;
	readonly error?: string;
	readonly startedAt?: string;
	readonly finishedAt?: string;
	readonly seconds?: number;
	readonly voice?: { readonly provider: string; readonly name: string; readonly rate?: number; readonly speed: number };
	readonly tools: Readonly<Record<string, string>>;
	readonly changed: readonly string[];
	readonly markdown?: string;
	readonly video: boolean;
	readonly captions: boolean;
	readonly beats: readonly Beat[];
	readonly steps: readonly Step[];
	readonly recipe: { readonly command?: string; readonly notes: readonly string[] };
	readonly warnings: readonly string[];
};
export type NamedRun = Run & { readonly name: string; readonly folder: string };
export type RunRow = { readonly name: string; readonly title: string; readonly status: string; readonly at: string; readonly seconds?: number; readonly picture?: string };
export type RunsData = { readonly folder: string | null; readonly runs: readonly RunRow[] };

export type Explainer = {
	readonly id: string;
	readonly folder: string;
	readonly title: string;
	readonly format?: Format;
	readonly problem?: string;
	readonly notes: readonly string[];
	readonly changed: string;
	readonly markdown: string;
	readonly stamp: string;
	readonly versions: readonly { readonly version: number; readonly at: string }[];
	readonly edited: boolean;
	readonly render: { readonly version: number; readonly status: "queued" | "running" | "done" | "failed"; readonly detail: string; readonly files: readonly { readonly name: string; readonly bytes: number }[]; readonly at: string } | null;
	readonly run?: Run;
	readonly tutor?: string;
};

const EVERY_MS = 5_000;

export type Live<T> = { readonly value?: T; readonly problem?: string; readonly gone?: boolean };

/** The answer at `path`, asked again every few seconds while the page shows. An unchanged answer changes nothing here. */
export function useLive<T>(path: string): Live<T> {
	const [live, setLive] = useState<{ path: string } & Live<T>>({ path });
	useEffect(() => {
		let last: string | undefined;
		let over = false;
		const ask = async () => {
			if (document.hidden) return;
			try {
				const response = await fetch(path);
				const text = await response.text();
				if (over || (response.ok && text === last)) return;
				last = response.ok ? text : undefined;
				setLive(response.ok ? { path, value: JSON.parse(text) as T } : { path, problem: text, gone: response.status === 404 });
			} catch {
				last = undefined;
				if (!over) setLive((now) => ({ ...now, path, problem: "The library is not answering. Is it still running in its terminal?" }));
			}
		};
		void ask();
		const timer = setInterval(ask, EVERY_MS);
		document.addEventListener("visibilitychange", ask);
		return () => {
			over = true;
			clearInterval(timer);
			document.removeEventListener("visibilitychange", ask);
		};
	}, [path]);
	// What was at another path is not this one's.
	return live.path === path ? live : {};
}

/** A version's Markdown, which never changes. */
export function useMarkdown(id: string, version: number | undefined): string | undefined {
	const [got, setGot] = useState<{ key: string; text: string }>();
	const key = `${id}/${version}`;
	useEffect(() => {
		if (version === undefined) return;
		let over = false;
		fetch(`/markdown/${key}`)
			.then((response) => response.text())
			.then((text) => over || setGot({ key, text }))
			.catch(() => {});
		return () => {
			over = true;
		};
	}, [key, version]);
	return got?.key === key ? got.text : undefined;
}

export const when = (at: string | undefined) => (at === undefined ? "" : new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }));
export const lasting = (seconds: number) => (seconds < 60 ? `${seconds.toFixed(1)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`);
