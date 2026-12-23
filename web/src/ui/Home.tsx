import { ButtonLink, Container, Heading, InlineCode, Link, Table, Text } from "@earendil-works/elanor-react";
import { at } from "../site.ts";
import { Code } from "./Code.tsx";
import css from "./Home.module.css";

const INSTALL = `git clone https://github.com/rikurb8/explainer
claude mcp add explainer -s user -- node "$PWD/explainer/mcp/server.mjs"`;

// A real run: Claude Code, the MCP server and pi-durable's README.
const ASKED = "Make me a one-page brief explaining what this project does.";
const RUN = [
	["write", "Version 1, 206 words."],
	["render", 'Failed. Panels fill 106% of the page. Does not fit the page: "Getting started". Cut words, or move a panel.'],
	["write", "Version 2, 160 words."],
	["render", "Done. Panels fill 89% of the page."],
	["look", "page.png"],
] as const;

export function Hero() {
	return (
		<Container render={<section aria-labelledby="hero" />} className={css.hero}>
			<Heading level={1} variant="marketing" size={1} id="hero">
				Explainers your agent can write
			</Heading>
			<Text className={css.lede}>
				Ask for a book, a one-page brief, a tutor that asks questions back, or a narrated video. Your agent writes Markdown;
				Explainer does the design and checks the result.
			</Text>
			<div className={css.actions}>
				<ButtonLink href={at("/gallery/")}>See the gallery</ButtonLink>
				<ButtonLink hierarchy="secondary" href={at("/playground/")}>
					Try it in the browser
				</ButtonLink>
			</div>
		</Container>
	);
}

const ROWS = [
	{ format: "Book", doc: "books", use: "Design docs, API guides, investigations", gives: "One HTML file with chapters, diagrams and steppers" },
	{ format: "One-pager", doc: "onepagers", use: "A brief, a poster, a cheat sheet to print", gives: "HTML, PNG and PDF, checked to fit the page" },
	{ format: "Walkthrough", doc: "walkthroughs", use: "Teaching a codebase or a system", gives: "One HTML page with a tutor and your sources in it" },
	{ format: "Video", doc: "videos", use: "A demo or a short explanation", gives: "MP4 with narration and captions" },
];

export function Rest() {
	return (
		<>
			<Container render={<section aria-labelledby="checks" />} className={css.pair}>
				<div>
					<Heading level={2} variant="marketing" size={3} id="checks">
						A page that does not fit is not done
					</Heading>
					<Text className={css.text}>
						Every build checks the agent's work. An unknown directive is refused with its name. A one-pager that runs over fails, and
						says which panel to cut. Then the agent looks at the picture, as you would.
					</Text>
					<Text className={css.text}>The design is fixed, so the agent spends its effort on the words. Every version is kept.</Text>
				</div>
				<div className={css.run}>
					<Text>{ASKED}</Text>
					<ol className={css.steps}>
						{RUN.map(([tool, said], index) => (
							<li key={index}>
								<code>{tool}</code>
								<span>{said}</span>
							</li>
						))}
					</ol>
				</div>
			</Container>

			<Container render={<section aria-labelledby="which" />} className={css.section}>
				<Heading level={2} variant="marketing" size={3} id="which">
					Which one to ask for
				</Heading>
				<div className={css.table}>
					<Table.Root>
						<Table.Head>
							<Table.Row>
								<Table.HeaderCell>Format</Table.HeaderCell>
								<Table.HeaderCell>Good for</Table.HeaderCell>
								<Table.HeaderCell>What you get</Table.HeaderCell>
							</Table.Row>
						</Table.Head>
						<Table.Body>
							{ROWS.map(({ format, doc, use, gives }) => (
								<Table.Row key={doc}>
									<Table.Cell>
										<Link href={at(`/docs/${doc}/`)}>{format}</Link>
									</Table.Cell>
									<Table.Cell>{use}</Table.Cell>
									<Table.Cell>{gives}</Table.Cell>
								</Table.Row>
							))}
						</Table.Body>
					</Table.Root>
				</div>
			</Container>

			<Container render={<section aria-labelledby="install" />} className={css.pair}>
				<div>
					<Heading level={2} variant="marketing" size={3} id="install">
						Give it to your agent
					</Heading>
					<Text className={css.text}>
						The MCP server runs on your machine and needs Node 22, with nothing to install. It brings the tools and the skill that says
						how to write. What it makes is kept as plain files in <InlineCode>~/Explainers</InlineCode>.
					</Text>
					<Text className={css.text}>
						Not on Claude Code? See <Link href={at("/docs/mcp/")}>other MCP clients</Link>, or{" "}
						<Link href={at("/docs/getting-started/")}>pi, Pi Roam and the command line</Link>.
					</Text>
				</div>
				<Code label="Copy the commands">{INSTALL}</Code>
			</Container>
		</>
	);
}
