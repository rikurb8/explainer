import { ButtonLink, Container, Heading, Link, Text } from "@earendil-works/elanor-react";
import type { Shot } from "../site.ts";
import css from "./Example.module.css";
import { Picture } from "./Picture.tsx";
import { Sides } from "./Sides.tsx";
import sides from "./Sides.module.css";

export type ExampleView = {
	readonly title: string;
	readonly kind: string;
	readonly description: string;
	readonly note?: string | undefined;
	readonly markdown: string;
	/** Where its files are, with a slash at the end. */
	readonly folder: string;
	/** How the page shows it. */
	readonly shows: "page" | "picture" | "video" | "link";
	readonly captions: boolean;
	readonly shot: Shot;
	readonly gallery: string;
};

export function Example({ title, kind, description, note, markdown, folder, shows, captions, shot, gallery }: ExampleView) {
	return (
		<Container width="full" className={css.example}>
			<Link href={gallery}>Gallery</Link>
			<header className={css.head}>
				<div>
					<Heading level={1} variant="marketing" size={3}>
						{title}
					</Heading>
					<Text className={css.description}>
						{description}
					</Text>
					{note === undefined ? null : <Text className={css.description}>{note}</Text>}
				</div>
				<div className={css.actions}>
					{shows === "video" ? null : <ButtonLink href={`${folder}index.html`}>{shows === "link" ? "Open the walkthrough" : "Open the page"}</ButtonLink>}
					{shows === "picture" ? (
						<ButtonLink hierarchy="secondary" href={`${folder}page.pdf`}>
							PDF
						</ButtonLink>
					) : null}
					<ButtonLink hierarchy="secondary" href={`${folder}source.md`} download={`${title}.md`}>
						Markdown
					</ButtonLink>
				</div>
			</header>
			<Sides markdown={markdown} label={kind} level={shows === "picture"}>
				{shows === "page" ? (
					// Its scripts run in an origin of its own, away from this site's.
					<iframe className={sides.page} src={`${folder}index.html`} title={title} sandbox="allow-scripts allow-popups" />
				) : shows === "video" ? (
					// biome-ignore lint/a11y/useMediaCaption: the films without a captions file show their words in the picture
					<video className={sides.video} src={`${folder}video.mp4`} poster={shot.src} controls playsInline preload="metadata">
						{captions ? <track kind="captions" src={`${folder}captions.vtt`} srcLang="en" label="English" /> : null}
					</video>
				) : (
					<a href={shows === "picture" ? `${folder}page.png` : `${folder}index.html`} className={sides.sheet}>
						<Picture shot={shot} alt={`${title}, the finished ${kind.toLowerCase()}`} sizes="(width < 64rem) 90vw, 55vw" eager />
					</a>
				)}
			</Sides>
		</Container>
	);
}
