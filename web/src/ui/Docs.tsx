import { type MarkdownComponents, type MarkdownHeadingProps, Markdown } from "@earendil-works/elanor-markdown/react";
import { Container, Heading, Link, SideNavigation, Strong, TableOfContents, Text } from "@earendil-works/elanor-react";
import { Children, isValidElement, type ReactNode } from "react";
import { at, DOCS } from "../site.ts";
import css from "./Docs.module.css";

export const slug = (text: string) =>
	text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

const textOf = (node: ReactNode): string =>
	Children.toArray(node)
		.map((child) => (isValidElement<{ children?: ReactNode }>(child) ? textOf(child.props.children) : String(child)))
		.join("");

function DocHeading({ depth, children }: MarkdownHeadingProps) {
	return (
		<Heading level={depth} size={depth} id={slug(textOf(children))}>
			{children}
		</Heading>
	);
}

const COMPONENTS: Partial<MarkdownComponents> = { heading: DocHeading };

/** Docs link to each other and to the site from its root, `/docs/mcp/`, wherever it is hosted. */
const address = (url: string, _kind: string, checked: string | null) => (url.startsWith("/") ? at(url) : checked);

const Piece = ({ text }: { text: string }) => <Markdown text={text} components={COMPONENTS} urlTransform={address} />;

/** `:::caution[Title]` blocks, which Markdown has no word for, stand between the pieces of the text. */
function pieces(markdown: string) {
	const parts = markdown.split(/^:::caution\[(.+)\]\n([\s\S]*?)^:::$/m);
	return parts.map((text, index) => {
		if (index % 3 === 0) return text.trim() === "" ? null : <Piece key={index} text={text} />;
		if (index % 3 === 1) return null;
		return (
			<aside key={index} className={css.caution}>
				<Strong>{parts[index - 1]}</Strong>
				<Piece text={text} />
			</aside>
		);
	});
}

export function headingsOf(markdown: string): string[] {
	const plain = markdown.replace(/^(```|~~~)[\s\S]*?^\1$/gm, "");
	return [...plain.matchAll(/^## (.+)$/gm)].map((match) => match[1]!.replaceAll("`", ""));
}

export type DocView = { readonly id: string; readonly title: string; readonly description: string; readonly markdown: string; readonly titles: Readonly<Record<string, string>>; readonly edit: string };

function Pages({ id, titles }: Pick<DocView, "id" | "titles">) {
	return (
		<SideNavigation.Root aria-label="Docs">
			{DOCS.map(({ label, pages }) => (
				<SideNavigation.Group key={label}>
					<SideNavigation.GroupLabel>{label}</SideNavigation.GroupLabel>
					<SideNavigation.List>
						{pages.map((page) => (
							<SideNavigation.Item key={page}>
								<SideNavigation.Link href={at(`/docs/${page}/`)} active={page === id}>
									{titles[page]}
								</SideNavigation.Link>
							</SideNavigation.Item>
						))}
					</SideNavigation.List>
				</SideNavigation.Group>
			))}
		</SideNavigation.Root>
	);
}

export function Docs({ id, title, description, markdown, titles, edit }: DocView) {
	const headings = headingsOf(markdown);
	return (
		<Container className={css.docs}>
			<div className={css.pages}>
				<Pages id={id} titles={titles} />
			</div>
			<details className={css.menu}>
				<summary>All docs</summary>
				<Pages id={id} titles={titles} />
			</details>
			<article className={css.article}>
				<Heading level={1} variant="marketing" size={3}>
					{title}
				</Heading>
				<Text className={css.description}>{description}</Text>
				{pieces(markdown)}
				<Text className={css.edit}>
					<Link href={edit}>Edit this page</Link>
				</Text>
			</article>
			<div className={css.contents}>
				{headings.length < 2 ? null : (
					<TableOfContents.StaticRoot>
						<TableOfContents.List>
							{headings.map((heading) => (
								<TableOfContents.Item key={heading}>
									<TableOfContents.Link href={`#${slug(heading)}`}>{heading}</TableOfContents.Link>
								</TableOfContents.Item>
							))}
						</TableOfContents.List>
						<TableOfContents.Indicator />
					</TableOfContents.StaticRoot>
				)}
			</div>
		</Container>
	);
}
