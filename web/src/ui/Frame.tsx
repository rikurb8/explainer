import { Container, Link, Text, TopNavigation } from "@earendil-works/elanor-react";
import { at, REPOSITORY } from "../site.ts";
import css from "./Frame.module.css";

const SECTIONS = [
	["gallery", "Gallery"],
	["playground", "Playground"],
	["docs", "Docs"],
] as const;

/** `wide`: as wide as the pages that put the Markdown beside its result. */
export function Header({ section, wide }: { section?: string | undefined; wide?: boolean }) {
	return (
		<TopNavigation.Root className={css.header}>
			<Container width={wide ? "full" : "capped"} className={wide ? `${css.bar} ${css.broad}` : css.bar}>
				<TopNavigation.Identity>
					<a href={at("/")} className={css.identity}>
						<img src={at("/favicon.svg")} alt="" width={28} height={28} />
						Explainer
					</a>
				</TopNavigation.Identity>
				<nav aria-label="Main" className={css.links}>
					{SECTIONS.map(([id, label]) => (
						<TopNavigation.Link key={id} href={at(`/${id}/`)} active={section === id}>
							{label}
						</TopNavigation.Link>
					))}
					<TopNavigation.Link href={REPOSITORY} className={css.wide}>
						GitHub
					</TopNavigation.Link>
				</nav>
			</Container>
		</TopNavigation.Root>
	);
}

export function Footer({ wide }: { wide?: boolean }) {
	return (
		<footer className={css.footer}>
			<Container width={wide ? "full" : "capped"} className={wide ? `${css.foot} ${css.broad}` : css.foot}>
				<Text>Explainer is open source under the MIT license.</Text>
				<nav aria-label="More" className={css.links}>
					<Link href={REPOSITORY}>Source on GitHub</Link>
					<Link href="https://elanor.earendil.com">Built with Elanor</Link>
				</nav>
			</Container>
		</footer>
	);
}
