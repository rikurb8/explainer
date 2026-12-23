import "@earendil-works/elanor-fonts/niphra-serif.css";
import "@earendil-works/elanor-fonts/niphra-mono.css";
import "@earendil-works/design-tokens/elanor.css";
import "@earendil-works/elanor-react/elanor.min.css";
import "../src/ui/site.css";
import { Container, Text, TopNavigation } from "@earendil-works/elanor-react";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import frame from "../src/ui/Frame.module.css";
import { type LibraryData, useLive } from "./data.ts";
import { ExplainerView } from "./Explainer.tsx";
import { Explainers, Runs } from "./Lists.tsx";
import { onLink, usePath } from "./route.ts";
import { RunView } from "./Run.tsx";

function App() {
	const path = usePath();
	const [place = "", name = ""] = path.split("/").slice(1).map(decodeURIComponent);
	const library = useLive<LibraryData>("/api/library");
	const inRuns = place === "r" || place === "runs";
	const wide = place === "e" || place === "r";
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [path]);
	return (
		<>
			<TopNavigation.Root className={frame.header}>
				<Container width={wide ? "full" : "capped"} className={wide ? `${frame.bar} ${frame.broad}` : frame.bar}>
					<TopNavigation.Identity>
						<a href="/" onClick={onLink} className={frame.identity}>
							<img src="/app/favicon.svg" alt="" width={28} height={28} />
							Library
						</a>
					</TopNavigation.Identity>
					{library.value?.runs ? (
						<nav aria-label="Main" className={frame.links}>
							<TopNavigation.Link href="/" onClick={onLink} active={!inRuns}>
								Explainers
							</TopNavigation.Link>
							<TopNavigation.Link href="/runs" onClick={onLink} active={inRuns}>
								Video runs
							</TopNavigation.Link>
						</nav>
					) : null}
				</Container>
			</TopNavigation.Root>
			<main>
				{library.problem === undefined ? null : (
					<Container width={wide ? "full" : "capped"} role="status">
						<Text>{library.problem}</Text>
					</Container>
				)}
				{place === "e" ? <ExplainerView key={name} id={name} /> : place === "r" ? <RunView key={name} name={name} /> : place === "runs" ? <Runs /> : <Explainers library={library.value} />}
			</main>
		</>
	);
}

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
