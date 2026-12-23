// One subject in every shape: a tab each, with the Markdown on the left and what it became on the right.
import { ButtonLink, Tabs } from "@earendil-works/elanor-react";
import type { Shot } from "../site.ts";
import { Picture } from "./Picture.tsx";
import css from "./Shapes.module.css";

export type Shape = { readonly id: string; readonly kind: string; readonly href: string; readonly source: string; readonly shot: Shot };

export function Shapes({ shapes }: { shapes: readonly Shape[] }) {
	return (
		<Tabs.Root defaultValue={shapes[0]!.id}>
			<div className={css.list}>
				<Tabs.List aria-label="Shapes of one subject">
					{shapes.map(({ id, kind }) => (
						<Tabs.Tab key={id} value={id}>
							{kind}
						</Tabs.Tab>
					))}
					<Tabs.Indicator />
				</Tabs.List>
			</div>
			{shapes.map(({ id, kind, href, source, shot }, index) => (
				<Tabs.Panel key={id} value={id} keepMounted className={css.panel}>
					<pre className={css.source} aria-label={`The ${kind.toLowerCase()}'s Markdown`}>
						{source}
					</pre>
					<div className={css.result}>
						<Picture shot={shot} alt={`The ${kind.toLowerCase()} it becomes`} sizes="(width < 64rem) 90vw, 640px" eager={index === 0} />
					</div>
					<div className={css.open}>
						<ButtonLink hierarchy="secondary" href={href}>
							Open the {kind.toLowerCase()}
						</ButtonLink>
					</div>
				</Tabs.Panel>
			))}
		</Tabs.Root>
	);
}
