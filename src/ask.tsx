// Asking the agent from the page: a draft while it is written, a change, and another explainer made from this one.
import { Button, Text, TextArea } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type Access, ErrorLine, useAction, useLinks, useMakeIn, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useState } from "react";
import { type Draft, type Format, type PageId, PageKind, TEXT_MAX } from "./contract.ts";
import styles from "./explainer.module.css";
import { FormatChoice } from "./make.tsx";
import { messages } from "./messages.ts";

type Write = Access<typeof PageKind.contract, "write">;

/** A way to the session that writes the page, unless the reader is in it. */
function DeskLink({ desk, workspace }: { readonly desk: WorkspaceId | null; readonly workspace: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	if (desk === null || desk === workspace) return null;
	return (
		<Button
			data-explainer-desk={desk}
			density="compact"
			hierarchy="tertiary"
			onClick={() => links.open({ kind: "workspace", workspace: desk })}
		>
			{t("openSession")}
		</Button>
	);
}

/** A page no version of which is there yet. Its make asked the agent; where that failed, its maker's look does. */
export function DraftScreen(props: {
	readonly draft: Draft;
	readonly desk: WorkspaceId | null;
	readonly workspace: WorkspaceId;
	readonly write: Write | undefined;
}) {
	const { draft, desk, workspace, write } = props;
	const { t } = useMessages(messages);
	const action = useAction(write);
	const begin = useEffectEvent((again: boolean) => {
		if (write !== undefined) void action.run((ctx) => write.begin({ again }, ctx));
	});
	const { asked, brief } = draft;
	const may = write !== undefined;
	useEffect(() => {
		if (!asked && may) begin(false);
	}, [asked, may]);
	return (
		<div className={styles.view} data-explainer-draft={asked ? "asked" : "new"}>
			<div className={styles.draft}>
				<Text className={styles.quiet}>{t(brief.format)}</Text>
				<Text className={styles.topic}>{brief.topic}</Text>
				<Text>{t(asked ? "writing" : action.pending ? "starting" : "notAsked")}</Text>
				<ErrorLine text={action.error} />
				<div className={styles.bar}>
					<DeskLink desk={desk} workspace={workspace} />
					{may && (
						<Button
							density="compact"
							hierarchy={asked ? "tertiary" : "primary"}
							onClick={() => void action.run((ctx) => write.begin({ again: true }, ctx))}
							pending={action.pending}
						>
							{t(asked ? "writeAgain" : "write")}
						</Button>
					)}
				</div>
			</div>
		</div>
	);
}

/** The box for changes, and "Turn into…". `small`: without the box. */
export function Changes(props: {
	readonly page: PageId;
	readonly workspace: WorkspaceId;
	readonly desk: WorkspaceId | null;
	readonly format: Format;
	readonly version: number;
	readonly name: string;
	readonly small: boolean;
	readonly write: Write;
}) {
	const { page, workspace, desk, format, version, name, small, write } = props;
	const { t } = useMessages(messages);
	const action = useAction(write);
	const [text, setText] = useState("");
	const [turning, setTurning] = useState(false);
	/** The version there was when the last request went. */
	const [sentAt, setSentAt] = useState<number>();
	const send = async () => {
		const sent = await action.run((ctx) => write.ask({ text: text.trim(), requestId: crypto.randomUUID() }, ctx));
		if (sent.kind !== "done") return;
		setText("");
		setSentAt(version);
	};
	if (turning)
		return <TurnInto close={() => setTurning(false)} format={format} name={name} page={page} workspace={workspace} />;
	return (
		<div className={styles.ask}>
			{!small && (
				<TextArea
					aria-label={t("askChange")}
					data-explainer-change=""
					maxLength={TEXT_MAX}
					onValueChange={setText}
					placeholder={t("askChange")}
					rows={2}
					value={text}
				/>
			)}
			<ErrorLine text={action.error} />
			<div className={styles.bar}>
				{!small && (
					<Button
						data-explainer-send-change=""
						density="compact"
						disabled={text.trim() === ""}
						onClick={() => void send()}
						pending={action.pending}
					>
						{t("send")}
					</Button>
				)}
				<Button density="compact" hierarchy="tertiary" onClick={() => setTurning(true)}>
					{t("turnInto")}
				</Button>
				<DeskLink desk={desk} workspace={workspace} />
				{sentAt === version && <Text className={styles.quiet}>{t("changing")}</Text>}
			</div>
		</div>
	);
}

/** Makes another explainer from this one, in the same place, and goes to it. */
function TurnInto(props: {
	readonly page: PageId;
	readonly workspace: WorkspaceId;
	readonly format: Format;
	readonly name: string;
	readonly close: () => void;
}) {
	const { page, workspace, format, name, close } = props;
	const { t } = useMessages(messages);
	const makeIn = useMakeIn();
	const links = useLinks();
	const action = useAction();
	const [into, setInto] = useState<Format>(format === "onepager" ? "walkthrough" : "onepager");
	const [focus, setFocus] = useState("");
	const create = async () => {
		const topic = focus.trim() === "" ? t("turnTopic", t(into), t(format)) : focus.trim();
		const made = await action.run((ctx) =>
			makeIn(
				workspace,
				PageKind,
				{ name: `${name.slice(0, 180)} (${t(into)})`, input: { brief: { topic, format: into, from: page } } },
				ctx,
			),
		);
		if (made.kind !== "done") return;
		close();
		links.open({ kind: "thing", workspace, thing: made.value.thing });
	};
	return (
		<div className={styles.ask} data-explainer-turn="">
			<FormatChoice onChange={setInto} value={into} without={format} />
			<TextArea
				aria-label={t("turnFocus")}
				maxLength={4_000}
				onValueChange={setFocus}
				placeholder={t("turnFocus")}
				rows={2}
				value={focus}
			/>
			<ErrorLine text={action.error} />
			<div className={styles.bar}>
				<Button density="compact" onClick={() => void create()} pending={action.pending}>
					{t("create")}
				</Button>
				<Button density="compact" hierarchy="tertiary" onClick={close}>
					{t("cancel")}
				</Button>
			</div>
		</div>
	);
}
