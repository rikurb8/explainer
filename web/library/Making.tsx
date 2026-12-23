// How a video was rendered: its beats, and the commands behind them.
import { Button, Heading, KeyValue, ProgressiveDisclosure, Table, Text } from "@earendil-works/elanor-react";
import { Fragment, useCallback, useRef } from "react";
import { lasting, type Run, type Step } from "./data.ts";
import css from "./Library.module.css";

export function useSeek() {
	const video = useRef<HTMLVideoElement>(null);
	const seek = useCallback((seconds: number) => {
		if (video.current === null) return;
		video.current.currentTime = seconds;
		video.current.scrollIntoView({ block: "nearest" });
	}, []);
	return { video, seek };
}

export function Beats({ run, frame, onSeek }: { run: Run; frame: (name: string) => string; onSeek: ((seconds: number) => void) | undefined }) {
	if (run.beats.length === 0) return null;
	return (
		<section aria-labelledby="beats" className={css.section}>
			<Heading level={2} size={4} id="beats">
				Beats
			</Heading>
			<ol className={css.beats}>
				{run.beats.map(({ id, title, narration, status, start, seconds, frame: name }) => {
					const picture = name === undefined ? <div className={css.none}>No picture</div> : <img src={frame(name)} alt={title} loading="lazy" />;
					return (
						<li key={id}>
							{onSeek === undefined || start === undefined ? (
								picture
							) : (
								<button type="button" onClick={() => onSeek(start)} aria-label={`Go to beat ${id}: ${title}`}>
									{picture}
								</button>
							)}
							<Text className={css.quiet}>
								{id}
								{seconds === undefined ? "" : `, ${lasting(seconds)}`}
								{status === "completed" ? "" : `, ${status}`}
							</Text>
							<Text>{narration}</Text>
						</li>
					);
				})}
			</ol>
		</section>
	);
}

const PARTS = [
	["speech", "Speech"],
	["frame", "Picture"],
	["encode", "Encoding"],
] as const;

const spent = (steps: readonly Step[]) => {
	const known = steps.filter(({ ms }) => ms !== undefined);
	return known.length === 0 ? "" : lasting(known.reduce((sum, { ms }) => sum + ms!, 0) / 1000);
};

export function Making({ run }: { run: Run }) {
	const { steps, beats, voice, tools, changed, startedAt, finishedAt, seconds } = run;
	const failed = steps.filter(({ status }) => status === "failed");
	const of = (stage: string, beat?: number) => steps.filter((step) => step.stage === stage && step.beat === beat);
	const took = startedAt === undefined || finishedAt === undefined ? undefined : (Date.parse(finishedAt) - Date.parse(startedAt)) / 1000;
	const spoken = [...new Set(steps.flatMap(({ beat }) => (beat === undefined ? [] : [beat])))];
	const facts: [string, string][] = [
		...(seconds === undefined ? [] : [["Video", lasting(seconds)] as [string, string]]),
		...(took === undefined || !Number.isFinite(took) ? [] : [["Render", lasting(took)] as [string, string]]),
		...(voice === undefined ? [] : [["Voice", [voice.provider === "say" ? "macOS" : "Mistral", voice.name, voice.speed === 1 ? "" : `at ${voice.speed}×`].filter(Boolean).join(" ")] as [string, string]]),
		...Object.entries(tools).map(([tool, version]) => [tool, version] as [string, string]),
		...(changed.length === 0 ? [] : [["Changed since", changed.join(", ")] as [string, string]]),
	];
	return (
		<section aria-labelledby="making" className={css.section}>
			<Heading level={2} size={4} id="making">
				How it was rendered
			</Heading>
			{failed.map((step, index) => (
				<pre key={index} className={css.problem}>
					{`${step.stage}${step.beat === undefined ? "" : ` of beat ${beats[step.beat]?.id ?? step.beat}`} failed\n${step.error === undefined || run.error?.includes(step.error) ? "" : `${step.error}\n`}${step.command}`}
				</pre>
			))}
			<KeyValue.Grid>
				{facts.map(([key, value]) => (
					<Fragment key={key}>
						<KeyValue.Key>{key}</KeyValue.Key>
						<KeyValue.Value>{value}</KeyValue.Value>
					</Fragment>
				))}
			</KeyValue.Grid>
			{steps.length === 0 ? null : (
				<ProgressiveDisclosure.Root>
					<ProgressiveDisclosure.Trigger render={<Button hierarchy="secondary" />}>Time and commands</ProgressiveDisclosure.Trigger>
					<ProgressiveDisclosure.Panel>
						<div className={css.times}>
							<Text className={css.quiet}>
								Setup {spent(of("setup")) || "unknown"}, assembly {spent(of("assembly")) || "not reached"}. Which command belongs to which beat is worked out from their order.
							</Text>
							<div className={css.wide}>
								<Table.Root>
									<Table.Head>
										<Table.Row>
											<Table.HeaderCell>Beat</Table.HeaderCell>
											{PARTS.map(([stage, label]) => (
												<Table.HeaderCell key={stage}>{label}</Table.HeaderCell>
											))}
										</Table.Row>
									</Table.Head>
									<Table.Body>
										{spoken.map((beat) => (
											<Table.Row key={beat}>
												<Table.Cell>{beats[beat]?.id ?? beat}</Table.Cell>
												{PARTS.map(([stage]) => (
													<Table.Cell key={stage}>{spent(of(stage, beat))}</Table.Cell>
												))}
											</Table.Row>
										))}
									</Table.Body>
								</Table.Root>
							</div>
							{/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard */}
							<pre className={css.commands} tabIndex={0}>
								{steps.map(({ command, status }) => (status === "done" ? command : `[${status}] ${command}`)).join("\n")}
							</pre>
						</div>
					</ProgressiveDisclosure.Panel>
				</ProgressiveDisclosure.Root>
			)}
		</section>
	);
}
