import { CodeSnippet, Container, CopyButton, Heading, InlineCode, Link, Text } from "@earendil-works/elanor-react";
import { useEffect } from "react";
import example from "../src/ui/Example.module.css";
import { Sides } from "../src/ui/Sides.tsx";
import sides from "../src/ui/Sides.module.css";
import { type NamedRun, useLive, when } from "./data.ts";
import css from "./Library.module.css";
import { statusOf } from "./Lists.tsx";
import { Beats, Making, useSeek } from "./Making.tsx";
import { onLink } from "./route.ts";

export function RunView({ name }: { name: string }) {
	const { value: run, problem, gone } = useLive<NamedRun>(`/api/runs/${encodeURIComponent(name)}`);
	const { video, seek } = useSeek();
	useEffect(() => {
		document.title = `${run?.title ?? name} · Library`;
	}, [run?.title, name]);
	if (run === undefined)
		return problem === undefined ? null : (
			<Container className={css.list}>
				<Text>{gone ? "This run is not there any more." : problem}</Text>
				<Link href="/runs" onClick={onLink}>
					Back to the runs
				</Link>
			</Container>
		);
	const at = (file: string) => `/run/${encodeURIComponent(name)}/${file}`;
	return (
		<Container width="full" className={example.example}>
			<Link href="/runs" onClick={onLink}>
				Video runs
			</Link>
			<header className={example.head}>
				<div>
					<Heading level={1} variant="marketing" size={3}>
						{run.title}
					</Heading>
					<Text className={example.description}>
						{statusOf(run.status)}
						{run.startedAt === undefined ? "" : `, started ${when(run.startedAt)}`}
					</Text>
					<div className={css.folder}>
						<InlineCode>{run.folder}</InlineCode>
						<CopyButton value={run.folder} aria-label="Copy the folder's path" />
					</div>
				</div>
			</header>
			<div className={css.state}>
				{run.error === undefined ? null : <pre className={css.problem}>{run.error}</pre>}
				{run.warnings.map((warning) => (
					<Text key={warning}>{warning}</Text>
				))}
			</div>
			<Sides markdown={run.markdown ?? ""} label="Video">
				{run.video ? (
					<video ref={video} className={sides.video} src={at("video.mp4")} poster={run.beats[0]?.frame && at(run.beats[0].frame)} controls playsInline preload="metadata">
						{run.captions ? <track kind="captions" src={at("captions.vtt")} srcLang="en" label="English" /> : null}
					</video>
				) : (
					<div className={sides.sheet}>
						<Text>This run left no video.</Text>
					</div>
				)}
			</Sides>
			<Beats run={run} frame={at} onSeek={run.video ? seek : undefined} />
			<Making run={run} />
			<section aria-labelledby="again" className={css.section}>
				<Heading level={2} size={4} id="again">
					Render it again
				</Heading>
				{run.recipe.command === undefined ? null : (
					<CodeSnippet actions={<CopyButton value={run.recipe.command} aria-label="Copy the command" />}>{run.recipe.command}</CodeSnippet>
				)}
				{run.recipe.notes.map((note) => (
					<Text key={note}>{note}</Text>
				))}
				<Text className={css.quiet}>The same settings, not the same film: the renderer, the tools and the voices may have changed.</Text>
			</section>
		</Container>
	);
}
