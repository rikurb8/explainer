import { CopyButton, Text } from "@earendil-works/elanor-react";
import type { ReactNode } from "react";
import css from "./Sides.module.css";

/** The Markdown beside what it became. `level`: the Markdown is as tall as the result, for a sheet. */
export function Sides({ markdown, label, level = false, children }: { markdown: string; label: ReactNode; level?: boolean; children: ReactNode }) {
	return (
		<div className={level ? `${css.sides} ${css.level}` : css.sides}>
			<section aria-label="Markdown" className={css.side}>
				<div className={css.label}>
					<Text>Markdown</Text>
					<CopyButton value={markdown} aria-label="Copy the Markdown" />
				</div>
				{/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard */}
				<pre className={css.source} tabIndex={0}>
					{markdown}
				</pre>
			</section>
			<section aria-label="Result" className={css.side}>
				<div className={css.label}>
					<Text>{label}</Text>
				</div>
				{children}
			</section>
		</div>
	);
}
