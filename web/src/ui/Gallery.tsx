import { Card, Container, Heading, SegmentedControl, Text } from "@earendil-works/elanor-react";
import { useState } from "react";
import { FORMATS, type Format, type Shot } from "../site.ts";
import css from "./Gallery.module.css";
import { Picture } from "./Picture.tsx";

export type GalleryRow = {
	readonly id: string;
	readonly format: Format;
	readonly title: string;
	readonly kind: string;
	readonly description: string;
	readonly href: string;
	readonly shot: Shot;
};

const ALL = "all";

export function Gallery({ rows }: { rows: readonly GalleryRow[] }) {
	const [shown, setShown] = useState<string>(ALL);
	return (
		<Container className={css.gallery}>
			<Heading level={1} variant="marketing" size={2}>
				Gallery
			</Heading>
			<Text className={css.lede}>Everything here was made from the Markdown beside it. Open one to read both.</Text>
			<div className={css.filter}>
				<SegmentedControl.Root
					aria-label="Format"
					value={[shown]}
					onValueChange={([next]) => {
						if (typeof next === "string") setShown(next);
					}}
				>
					<SegmentedControl.Item value={ALL}>All</SegmentedControl.Item>
					{Object.entries(FORMATS).map(([format, label]) => (
						<SegmentedControl.Item key={format} value={format}>
							{label}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			</div>
			<ul className={css.rows}>
				{rows
					.filter(({ format }) => shown === ALL || format === shown)
					.map(({ id, title, kind, description, href, shot }) => (
						<li key={id}>
							<Card padded={false} render={<a href={href} />} className={css.card}>
								<div className={css.picture}>
									<Picture shot={shot} alt="" sizes="(width < 48rem) 90vw, 380px" />
								</div>
								<div className={css.words}>
									<Text className={css.kind}>{kind}</Text>
									<Heading level={2}>{title}</Heading>
									<Text className={css.description}>{description}</Text>
								</div>
							</Card>
						</li>
					))}
			</ul>
		</Container>
	);
}
