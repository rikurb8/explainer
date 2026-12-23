import { Container, Heading, Text } from "@earendil-works/elanor-react";
import { useState } from "react";
import { FORMATS, type Format, type Shot } from "../site.ts";
import { Cards, Filter } from "./Cards.tsx";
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

const OPTIONS = { all: "All", ...FORMATS };

export function Gallery({ rows }: { rows: readonly GalleryRow[] }) {
	const [shown, setShown] = useState("all");
	return (
		<Container className={css.gallery}>
			<Heading level={1} variant="marketing" size={2}>
				Gallery
			</Heading>
			<Text className={css.lede}>Everything here was made from the Markdown beside it. Open one to read both.</Text>
			<div className={css.filter}>
				<Filter label="Format" value={shown} options={OPTIONS} onChange={setShown} />
			</div>
			<Cards
				rows={rows
					.filter(({ format }) => shown === "all" || format === shown)
					.map(({ description, shot, ...row }) => ({ ...row, text: description, picture: <Picture shot={shot} alt="" sizes="(width < 48rem) 90vw, 380px" /> }))}
			/>
		</Container>
	);
}
