import { ButtonLink, Container, CopyButton, Dropdown, Heading, InlineCode, Link, Text } from "@earendil-works/elanor-react";
import { useEffect, useState } from "react";
import example from "../src/ui/Example.module.css";
import { Sides } from "../src/ui/Sides.tsx";
import sides from "../src/ui/Sides.module.css";
import { type Explainer, useLive, useMarkdown, when } from "./data.ts";
import css from "./Library.module.css";
import { KINDS } from "./Lists.tsx";
import { Beats, Making, useSeek } from "./Making.tsx";
import { onLink } from "./route.ts";

const NOW = "now";

export function ExplainerView({ id }: { id: string }) {
	const { value, problem, gone } = useLive<Explainer>(`/api/explainers/${encodeURIComponent(id)}`);
	useEffect(() => {
		document.title = `${value?.title ?? id} · Library`;
	}, [value?.title, id]);
	if (value === undefined)
		return problem === undefined ? null : (
			<Container className={css.list}>
				<Text>{gone ? "This explainer is not in the library any more." : problem}</Text>
				<Link href="/" onClick={onLink}>
					Back to the library
				</Link>
			</Container>
		);
	return <Shown explainer={value} />;
}

function Shown({ explainer }: { explainer: Explainer }) {
	const { id, title, format, versions, edited, render, run, markdown } = explainer;
	const [chosen, setChosen] = useState<string>(NOW);
	const old = chosen === NOW ? undefined : Number(chosen);
	const oldMarkdown = useMarkdown(id, old);
	const { video, seek } = useSeek();
	const newest = versions.at(-1)?.version ?? 0;

	const files = render?.files ?? [];
	const has = (name: string) => files.some((file) => file.name === name);
	// A picture or a film stands for the text only while it is of this version.
	const current = render !== null && render.version === newest && !edited;
	const sheet = old === undefined && format === "onepager" && current && render.status === "done" && has("page.png");
	const film = old === undefined && format === "video" && run?.video === true;
	const kind = format === undefined ? "Explainer" : KINDS[format];

	const items = [
		{ value: NOW, label: edited ? "Edited by hand" : `Version ${newest}, the newest` },
		...versions
			.filter(({ version }) => edited || version !== newest)
			.reverse()
			.map(({ version, at }) => ({ value: String(version), label: `Version ${version}, ${when(at)}` })),
	];
	const page = `/page/${id}/${chosen}`;

	return (
		<Container width="full" className={example.example}>
			<Link href="/" onClick={onLink}>
				Library
			</Link>
			<header className={example.head}>
				<div>
					<Heading level={1} variant="marketing" size={3}>
						{title}
					</Heading>
					<Text className={example.description}>
						{kind}, changed {when(explainer.changed)}
					</Text>
					<div className={css.folder}>
						<InlineCode>{explainer.folder}</InlineCode>
						<CopyButton value={explainer.folder} aria-label="Copy the folder's path" />
					</div>
				</div>
				<div className={example.actions}>
					{items.length === 1 ? null : (
						<Dropdown.Root items={items} value={chosen} onValueChange={(next) => next !== null && setChosen(next)}>
							<Dropdown.Trigger aria-label="Version">
								<Dropdown.Value />
								<Dropdown.Icon />
							</Dropdown.Trigger>
							<Dropdown.Portal>
								<Dropdown.Positioner>
									<Dropdown.Popup>
										<Dropdown.List>
											{items.map((item) => (
												<Dropdown.Item key={item.value} value={item.value}>
													<Dropdown.ItemText>{item.label}</Dropdown.ItemText>
													<Dropdown.ItemIndicator />
												</Dropdown.Item>
											))}
										</Dropdown.List>
									</Dropdown.Popup>
								</Dropdown.Positioner>
							</Dropdown.Portal>
						</Dropdown.Root>
					)}
					{old === undefined && explainer.tutor !== undefined ? (
						<ButtonLink href={explainer.tutor} target="_blank" rel="noreferrer">
							Open with its tutor
						</ButtonLink>
					) : (
						<ButtonLink href={page} target="_blank" rel="noreferrer">
							Open the page
						</ButtonLink>
					)}
					{old === undefined
						? files
								.filter(({ name }) => /\.(png|pdf|mp4)$/.test(name))
								.map(({ name }) => (
									<ButtonLink key={name} hierarchy="secondary" href={`/file/${id}/${name}`} download={`${id}${name.slice(name.lastIndexOf("."))}`}>
										{name.slice(name.lastIndexOf(".") + 1).toUpperCase()}
									</ButtonLink>
								))
						: null}
				</div>
			</header>

			{old === undefined ? <State explainer={explainer} newest={newest} current={current} /> : null}

			<Sides markdown={(old === undefined ? markdown : oldMarkdown) ?? ""} label={film && !current ? `${kind} of version ${render?.version}` : kind} level={sheet}>
				{sheet ? (
					<div className={sides.sheet}>
						<img className={css.page} src={`/file/${id}/page.png?${render.version}`} alt={`${title}, as printed`} />
					</div>
				) : film ? (
					<video ref={video} className={sides.video} src={`/file/${id}/video.mp4?${render?.version}`} poster={run.beats[0]?.frame && `/file/${id}/${run.beats[0].frame}?${render?.version}`} controls playsInline preload="metadata">
						<track kind="captions" src={`/file/${id}/captions.vtt?${render?.version}`} srcLang="en" label="English" />
					</video>
				) : (
					// Its scripts run in an origin of its own, away from the library's.
					<iframe key={old ?? explainer.stamp} className={sides.page} src={old === undefined ? `${page}?${explainer.stamp}` : page} title={title} sandbox="allow-scripts allow-popups" />
				)}
			</Sides>

			{old === undefined && run !== undefined ? (
				<>
					<Beats run={run} frame={(name) => `/file/${id}/${name}?${render?.version}`} onSeek={film ? seek : undefined} />
					<Making run={run} />
				</>
			) : null}
		</Container>
	);
}

/** What a person should know before reading on: that it does not build, was edited, renders, or failed to. */
function State({ explainer, newest, current }: { explainer: Explainer; newest: number; current: boolean }) {
	const { problem, edited, render, notes, format } = explainer;
	const lines = [
		...(edited ? [`You edited this by hand. It becomes version ${newest + 1} when an agent next uses it.`] : []),
		...(render === null || current || render.status !== "done" ? [] : [`Its files are of version ${render.version}. Ask your agent to render it again.`]),
		...(render?.status === "queued" ? ["Its render waits for its turn."] : []),
		...(render?.status === "running" ? [`Rendering. ${render.detail}`] : []),
	];
	return (
		<div className={css.state} role="status">
			{problem === undefined ? null : <pre className={css.problem}>{`Does not build: ${problem}`}</pre>}
			{render?.status === "failed" ? <pre className={css.problem}>{`The render of version ${render.version} failed.\n${render.detail}`}</pre> : null}
			{lines.map((line) => (
				<Text key={line}>{line}</Text>
			))}
			{notes.length === 0 || render?.status === "failed" || (format === "video" && render !== null) ? null : <pre className={css.notes}>{notes.join("\n")}</pre>}
		</div>
	);
}
