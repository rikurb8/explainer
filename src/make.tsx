// "+ New" for an explainer: what it should explain and as what. The agent writes it; Markdown one already has goes in
// as it is.
import { Button, Input, SegmentedControl, Text, TextArea } from "@earendil-works/elanor-react";
import { type MakeProps, useMakeState, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { Brief, Format } from "./contract.ts";
import styles from "./explainer.module.css";
import { messages } from "./messages.ts";

type MakeInput = { markdown?: string; brief?: Brief };

const FORMATS = ["book", "onepager", "walkthrough", "video"] as const satisfies readonly Format[];
const FOR = { book: "bookFor", onepager: "onepagerFor", walkthrough: "walkthroughFor", video: "videoFor" } as const;

/** The name a topic gives: its first words, up to a sentence's end. */
export function nameOf(topic: string): string {
	const line = topic
		.trim()
		.split(/[\n.?!]/)[0]!
		.trim();
	return line.length <= 60 ? line : `${line.slice(0, 60).replace(/\s+\S*$/, "")}…`;
}

export function FormatChoice(props: {
	readonly value: Format;
	readonly without?: Format;
	readonly onChange: (format: Format) => void;
}) {
	const { value, without, onChange } = props;
	const { t } = useMessages(messages);
	return (
		<>
			<SegmentedControl.Root
				aria-label={t("format")}
				onValueChange={([picked]) => {
					if (picked !== undefined) onChange(picked);
				}}
				value={[value]}
			>
				{FORMATS.filter((format) => format !== without).map((format) => (
					<SegmentedControl.Item data-explainer-format={format} key={format} value={format}>
						{t(format)}
					</SegmentedControl.Item>
				))}
			</SegmentedControl.Root>
			<Text className={styles.quiet}>{t(FOR[value])}</Text>
		</>
	);
}

export function PageMake({ onState, prefill }: MakeProps<MakeInput>) {
	const { t } = useMessages(messages);
	const [pasting, setPasting] = useState(prefill?.markdown !== undefined);
	const [markdown, setMarkdown] = useState(prefill?.markdown ?? "");
	const [topic, setTopic] = useState(prefill?.brief?.topic ?? "");
	const [format, setFormat] = useState<Format>(prefill?.brief?.format ?? "book");
	const [audience, setAudience] = useState(prefill?.brief?.audience ?? "");
	const [sources, setSources] = useState(prefill?.brief?.sources ?? "");
	const from = prefill?.brief?.from;
	useMakeState(onState, () => {
		if (pasting)
			return markdown.trim() === ""
				? { kind: "missing", line: t("markdownMissing") }
				: { kind: "ready", input: { markdown } };
		if (topic.trim() === "") return { kind: "missing", line: t("topicMissing") };
		const brief: Brief = {
			topic: topic.trim(),
			format,
			...(audience.trim() === "" ? {} : { audience: audience.trim() }),
			...(sources.trim() === "" ? {} : { sources: sources.trim() }),
			...(from === undefined ? {} : { from }),
		};
		return { kind: "ready", input: { brief }, name: nameOf(topic) };
	}, [pasting, markdown, topic, format, audience, sources, from, t]);
	return (
		<div className={styles.form} data-explainer-make="">
			{pasting ? (
				<TextArea
					aria-label={t("makeMarkdown")}
					monospace
					onValueChange={setMarkdown}
					placeholder={t("makeMarkdown")}
					rows={12}
					value={markdown}
				/>
			) : (
				<>
					<Text className={styles.question}>{t("topic")}</Text>
					<TextArea
						aria-label={t("topic")}
						data-explainer-topic=""
						maxLength={4_000}
						onValueChange={setTopic}
						placeholder={t("topicHint")}
						rows={3}
						value={topic}
					/>
					<FormatChoice onChange={setFormat} value={format} />
					<Input
						aria-label={t("audience")}
						maxLength={1_000}
						onChange={(event) => setAudience(event.currentTarget.value)}
						placeholder={t("audience")}
						value={audience}
					/>
					<TextArea
						aria-label={t("sources")}
						maxLength={4_000}
						onValueChange={setSources}
						placeholder={t("sources")}
						rows={2}
						value={sources}
					/>
				</>
			)}
			<div>
				<Button density="compact" hierarchy="tertiary" onClick={() => setPasting(!pasting)}>
					{t(pasting ? "haveIdea" : "haveMarkdown")}
				</Button>
			</div>
		</div>
	);
}
