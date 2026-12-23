import { Button, Container, Heading, SegmentedControl, Text, TextArea } from "@earendil-works/elanor-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import book from "../../../book.css?raw";
import onepager from "../../../onepager.css?raw";
import { type Preview, preview } from "../preview.ts";
import { FORMATS, type Format } from "../site.ts";
import css from "./Playground.module.css";

const STYLES = { book, onepager };

type Built = { readonly shown: Preview | undefined; readonly problem?: string };

export function Playground({ starters }: { starters: Readonly<Record<Format, string>> }) {
	const [format, setFormat] = useState<Format>("book");
	const [texts, setTexts] = useState(starters);
	const written = texts[format];
	// Deferred together: a text is never built as another format's.
	const typed = useDeferredValue(useMemo(() => ({ format, text: written }), [format, written]));
	const last = useRef<Partial<Record<Format, Preview>>>({});
	// Markdown that doesn't build keeps the last page that did.
	const { shown, problem } = useMemo<Built>(() => {
		try {
			const now = preview(typed.text, STYLES);
			last.current[typed.format] = now;
			return { shown: now };
		} catch (error) {
			return { shown: last.current[typed.format], problem: error instanceof Error ? error.message : String(error) };
		}
	}, [typed]);

	const write = (next: string) => setTexts((now) => ({ ...now, [format]: next }));
	const download = () => {
		const url = URL.createObjectURL(new Blob([written], { type: "text/markdown" }));
		const link = Object.assign(document.createElement("a"), { href: url, download: `${format}.md` });
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};

	return (
		<Container width="full" className={css.playground}>
			<Heading level={1} variant="marketing" size={3}>
				Playground
			</Heading>
			<Text className={css.lede}>
				The real builder, running in your browser. Nothing you type leaves this page, and it is gone when you close it.
			</Text>
			<div className={css.bar}>
				<div className={css.formats}>
					<SegmentedControl.Root
						aria-label="Format"
						value={[format]}
						onValueChange={([next]) => {
							if (typeof next === "string") setFormat(next as Format);
						}}
					>
						{Object.entries(FORMATS).map(([id, label]) => (
							<SegmentedControl.Item key={id} value={id}>
								{label}
							</SegmentedControl.Item>
						))}
					</SegmentedControl.Root>
				</div>
				<div className={css.actions}>
					<Button hierarchy="tertiary" disabled={written === starters[format]} onClick={() => write(starters[format])}>
						Start over
					</Button>
					<Button hierarchy="secondary" onClick={download}>
						Download Markdown
					</Button>
				</div>
			</div>
			<div className={css.sides}>
				<TextArea
					className={css.source}
					monospace
					spellCheck={false}
					aria-label="Markdown"
					aria-describedby="playground-says"
					value={written}
					onChange={(event) => write(event.currentTarget.value)}
				/>
				<iframe className={css.page} title="Preview" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={shown?.html ?? ""} />
			</div>
			<output id="playground-says" className={problem === undefined ? css.notes : css.problem}>
				{problem === undefined ? [...(shown?.notes ?? []), ...SAYS[typed.format]].join("\n") : `Does not build: ${problem}`}
			</output>
		</Container>
	);
}

/** What the preview leaves out. */
const SAYS: Readonly<Record<Format, readonly string[]>> = {
	book: [],
	onepager: ["Whether it fits is checked when it is rendered, in Chrome."],
	walkthrough: ["This is what a reader sees first. The tutor comes with the built page."],
	video: ["This is the storyboard. Rendering adds the voice, the motion and the captions."],
};
