// The explainer on the page: its view, its make form (`make.tsx`), and what a person said to the tutor in the transcript.
import { Text } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { MenuBookIcon, Recommended, thingPage } from "@earendil-works/pi-roam/v1/web";
import { type EntryRendererProps, entryRenderer } from "@earendil-works/pi-roam/v1/web/transcript";
import { PageKind, PageView, Said, type SaidData } from "./contract.ts";
import styles from "./explainer.module.css";
import { PageMake } from "./make.tsx";
import { messages } from "./messages.ts";
import { PAGE_READ, PageScreen } from "./page-view.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, PageKind, {
		title: messages.message("kindTitle"),
		icon: MenuBookIcon,
		make: { component: PageMake },
		views: [
			{
				id: PageView,
				title: messages.message("view"),
				area: "main",
				component: PageScreen,
				read: PAGE_READ,
				keepMounted: true,
			},
		],
	});
	entryRenderer(self, Said, SaidBody);
	// "+ New" offers it among the first where people work.
	self.contribute(Recommended, [
		{ place: Project, kinds: [PageKind] },
		{ place: SessionWorkspace, kinds: [PageKind] },
	]);
	self.contribute(Translations, messages.translations);
});

function SaidBody({ entry }: EntryRendererProps<SaidData>) {
	return (
		<div data-explainer-said={entry.data.page}>
			<Text className={styles.quiet}>{entry.data.name}</Text>
			<Text className={styles.words}>{entry.data.text}</Text>
		</div>
	);
}
