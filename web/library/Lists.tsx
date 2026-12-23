import { CodeSnippet, Container, CopyButton, EmptyState, Heading, InlineCode, Search, Text } from "@earendil-works/elanor-react";
import { type ReactNode, useDeferredValue, useEffect, useState } from "react";
import { type CardRow, Cards, Filter } from "../src/ui/Cards.tsx";
import { type Format, type LibraryData, lasting, type Row, type RunRow, type RunsData, useLive, when } from "./data.ts";
import css from "./Library.module.css";
import { onLink } from "./route.ts";

const FORMATS: Readonly<Record<string, string>> = { all: "All", book: "Books", onepager: "One-pagers", walkthrough: "Walkthroughs", video: "Videos" };
export const KINDS: Readonly<Record<Format, string>> = { book: "Book", onepager: "One-pager", walkthrough: "Walkthrough", video: "Video" };

/** A page as wide as its design, small. */
function Still({ row }: { row: Row }) {
	const shape = row.format === "onepager" ? css.sheet : row.format === "video" ? css.scene : css.leaf;
	return (
		<div className={`${css.still} ${shape}`}>
			<iframe src={`/still/${row.id}/now?${encodeURIComponent(row.changed)}`} title="" tabIndex={-1} aria-hidden loading="lazy" sandbox="" />
		</div>
	);
}

/** A list with a search and a filter over it. */
function List({ title, where, searching, filter, rows, empty }: { title: string; where: ReactNode; searching: string; filter: { label: string; options: Readonly<Record<string, string>> }; rows: readonly (CardRow & { readonly group: string })[]; empty: ReactNode }) {
	const [asked, setAsked] = useState("");
	const [group, setGroup] = useState("all");
	const words = useDeferredValue(asked).trim().toLowerCase().split(/\s+/).filter(Boolean);
	const found = rows.filter((row) => (group === "all" || row.group === group) && words.every((word) => `${row.title} ${row.id}`.toLowerCase().includes(word)));
	useEffect(() => {
		document.title = `${title} · Explainer`;
	}, [title]);
	return (
		<Container className={css.list}>
			<Heading level={1} variant="marketing" size={3}>
				{title}
			</Heading>
			<Text className={css.quiet}>{where}</Text>
			{rows.length === 0 ? (
				empty
			) : (
				<>
					<div className={css.tools}>
						<Search aria-label={searching} placeholder={searching} value={asked} onChange={(event) => setAsked(event.currentTarget.value)} />
						<Filter label={filter.label} value={group} options={filter.options} onChange={setGroup} />
					</div>
					{found.length === 0 ? <Text>Nothing here matches.</Text> : <Cards rows={found} />}
				</>
			)}
		</Container>
	);
}

const ADD = "claude mcp add explainer -s user -- node /path/to/explainer/mcp/server.mjs";

export function Explainers({ library }: { library: LibraryData | undefined }) {
	if (library === undefined) return null;
	return (
		<List
			title="Library"
			where={<InlineCode>{library.folder}</InlineCode>}
			searching="Search explainers"
			filter={{ label: "Format", options: FORMATS }}
			rows={library.explainers.map((row) => ({
				id: row.id,
				group: row.format ?? "",
				href: `/e/${row.id}`,
				onOpen: onLink,
				kind: row.format === undefined ? "Does not build" : KINDS[row.format],
				title: row.title,
				text: `Version ${row.version}, ${when(row.changed)}`,
				picture: row.picture === undefined ? <Still row={row} /> : <img className={css.shot} src={`/file/${row.id}/${row.picture}?${row.version}`} alt="" loading="lazy" />,
			}))}
			empty={
				<EmptyState.Root>
					<EmptyState.Body>
						<EmptyState.Copy>
							<EmptyState.Title level={2}>Nothing here yet</EmptyState.Title>
							<EmptyState.Description>Give your agent the MCP server and ask it for an explainer. It shows up here as it is written.</EmptyState.Description>
						</EmptyState.Copy>
						<CodeSnippet actions={<CopyButton value={ADD} aria-label="Copy the command" />}>{ADD}</CodeSnippet>
					</EmptyState.Body>
				</EmptyState.Root>
			}
		/>
	);
}

const ENDED: Readonly<Record<string, string>> = { all: "All", completed: "Finished", failed: "Failed", other: "Unfinished" };
/** An archive that says it is running may have lost its renderer; nothing here can tell. */
export const statusOf = (status: string) => (status === "completed" ? "Finished" : status === "failed" ? "Failed" : status === "running" ? "Under way, or cut short" : `Unknown (${status})`);

export function Runs() {
	const { value, problem } = useLive<RunsData>("/api/runs");
	if (value === undefined) return problem === undefined ? null : <Container>{problem}</Container>;
	return (
		<List
			title="Video runs"
			where={value.folder === null ? "Start the library with --runs to see the archives of video.mjs." : <InlineCode>{value.folder}</InlineCode>}
			searching="Search runs"
			filter={{ label: "Outcome", options: ENDED }}
			rows={value.runs.map((run: RunRow) => ({
				id: run.name,
				group: run.status in ENDED ? run.status : "other",
				href: `/r/${encodeURIComponent(run.name)}`,
				onOpen: onLink,
				kind: statusOf(run.status),
				title: run.title,
				text: `${run.name}\n${[when(run.at), run.seconds === undefined ? "" : lasting(run.seconds)].filter(Boolean).join(", ")}`,
				picture: run.picture === undefined ? null : <img className={css.shot} src={`/run/${encodeURIComponent(run.name)}/${run.picture}`} alt="" loading="lazy" />,
			}))}
			empty={<Text>There are no runs in this folder.</Text>}
		/>
	);
}
