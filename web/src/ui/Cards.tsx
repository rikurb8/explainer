import { Card, Heading, SegmentedControl, Text } from "@earendil-works/elanor-react";
import type { ReactNode } from "react";
import css from "./Cards.module.css";

/** One of several, one always chosen; the first is "all". */
export function Filter({ label, value, options, onChange }: { label: string; value: string; options: Readonly<Record<string, string>>; onChange: (value: string) => void }) {
	return (
		<div className={css.filter}>
			<SegmentedControl.Root
				aria-label={label}
				value={[value]}
				onValueChange={([next]) => {
					if (typeof next === "string") onChange(next);
				}}
			>
				{Object.entries(options).map(([id, text]) => (
					<SegmentedControl.Item key={id} value={id}>
						{text}
					</SegmentedControl.Item>
				))}
			</SegmentedControl.Root>
		</div>
	);
}

export type CardRow = {
	readonly id: string;
	readonly href: string;
	readonly kind: ReactNode;
	readonly title: string;
	readonly text: string;
	readonly picture: ReactNode;
	readonly onOpen?: (event: React.MouseEvent) => void;
};

/** Explainers as sheets on a table. */
export function Cards({ rows }: { rows: readonly CardRow[] }) {
	return (
		<ul className={css.rows}>
			{rows.map(({ id, href, kind, title, text, picture, onOpen }) => (
				<li key={id}>
					{/* biome-ignore lint/a11y/useAnchorContent: Card puts its children in the link */}
					<Card padded={false} render={<a href={href} onClick={onOpen} />} className={css.card}>
						<div className={css.picture}>{picture}</div>
						<div className={css.words}>
							<Text className={css.quiet}>{kind}</Text>
							<Heading level={2}>{title}</Heading>
							<Text className={css.text}>{text}</Text>
						</div>
					</Card>
				</li>
			))}
		</ul>
	);
}
