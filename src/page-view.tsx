// An explainer's view: a version in its sandboxed frame under a bar with the versions, the render and its files; a
// rendered video in a player; a walkthrough's lessons with the reader's answers.
import { Button, IconButton, Text, TextArea } from "@earendil-works/elanor-react";
import {
	type Access,
	ChevronLeftIcon,
	ChevronRightIcon,
	ErrorLine,
	type ThingViewProps,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useState } from "react";
import { Changes, DraftScreen } from "./ask.tsx";
import { type Course, type Lesson, type PageKind, type Render, TEXT_MAX, type VersionRow } from "./contract.ts";
import styles from "./explainer.module.css";
import { messages } from "./messages.ts";

export const PAGE_READ = ["newest", "render", "course", "draft", "desk", "name"] as const;

type Read = Access<typeof PageKind.contract, "read">;
type Write = Access<typeof PageKind.contract, "write">;
type Shown = { readonly version: number } | { readonly lesson: number };

export function PageScreen({ held, workspace, thing }: ThingViewProps<typeof PageKind, typeof PAGE_READ>) {
	const { newest, render, course, draft, desk, name } = held.data;
	const read = held.can.read;
	const write = held.can.write;
	if (read === undefined) return null;
	if (draft !== null && !draft.written)
		return <DraftScreen desk={desk} draft={draft} workspace={workspace} write={write} />;
	return (
		<div className={styles.view}>
			{newest.format === "walkthrough" ? (
				<Walkthrough course={course} newest={newest} read={read} write={write} />
			) : (
				<Versions newest={newest} read={read} render={render} write={write} />
			)}
			{write !== undefined && (
				<Changes
					desk={desk}
					format={newest.format}
					name={name}
					page={thing}
					// A walkthrough's own box talks to the tutor: only one box shows.
					small={newest.format === "walkthrough"}
					version={newest.version}
					workspace={workspace}
					write={write}
				/>
			)}
		</div>
	);
}

function Stepper(props: {
	readonly at: number;
	readonly least: number;
	readonly most: number;
	readonly label: string;
	readonly older: string;
	readonly newer: string;
	readonly go: (at: number) => void;
}) {
	const { at, least, most, label, older, newer, go } = props;
	return (
		<>
			<IconButton aria-label={older} disabled={at <= least} onClick={() => go(at - 1)}>
				<ChevronLeftIcon />
			</IconButton>
			<Text>{label}</Text>
			<IconButton aria-label={newer} disabled={at >= most} onClick={() => go(at + 1)}>
				<ChevronRightIcon />
			</IconButton>
		</>
	);
}

/** A book, a one-pager or a video: its versions and its files. */
function Versions(props: {
	readonly newest: VersionRow;
	readonly render: Render | null;
	readonly read: Read;
	readonly write: Write | undefined;
}) {
	const { newest, render, read, write } = props;
	const { t } = useMessages(messages);
	const action = useAction(read);
	const [picked, setPicked] = useState<number>();
	const [storyboard, setStoryboard] = useState(false);
	const shown = picked === undefined || picked >= newest.version ? newest.version : picked;
	const busy = render?.status === "queued" || render?.status === "running";
	const video = render?.files.some(({ name }) => name === "video.mp4") === true && shown === newest.version;
	const files = [
		...(newest.format === "video" ? [] : [`v${shown}.html`]),
		...(render?.files ?? []).map(({ name }) => name),
	];
	const download = (name: string) =>
		action.run(async (ctx) => {
			const { url } = await read.file({ name }, ctx);
			const link = document.createElement("a");
			link.href = url;
			link.download = "";
			link.click();
		});
	return (
		<div className={styles.view} data-explainer-view={newest.format}>
			<div className={styles.bar}>
				<Stepper
					at={shown}
					go={(at) => setPicked(at === newest.version ? undefined : at)}
					label={t("version", shown)}
					least={1}
					most={newest.version}
					newer={t("newer")}
					older={t("older")}
				/>
				{newest.format !== "book" && write !== undefined && (
					<Button
						data-explainer-render=""
						density="compact"
						disabled={busy}
						hierarchy="secondary"
						onClick={() => action.run((ctx) => write.startRender({}, ctx))}
					>
						{t(newest.format === "video" ? "makeVideo" : "makeExports")}
					</Button>
				)}
				{video && (
					<Button density="compact" hierarchy="tertiary" onClick={() => setStoryboard(!storyboard)}>
						{t(storyboard ? "showVideo" : "showStoryboard")}
					</Button>
				)}
				{files.map((name) => (
					<Button density="compact" hierarchy="tertiary" key={name} onClick={() => download(name)}>
						{t("download", name.endsWith(".html") ? "HTML" : name.slice(name.lastIndexOf(".") + 1).toUpperCase())}
					</Button>
				))}
			</div>
			<ErrorLine text={action.error} />
			{render !== null && (render.status !== "done" || render.version !== newest.version) && (
				<Text className={styles.quiet} data-explainer-render-status={render.status}>
					{render.status === "done" ? "" : `${t(render.status)}: ${render.detail} `}(
					{t("forVersion", render.version)})
				</Text>
			)}
			{video && !storyboard ? (
				<Player key={render?.at} read={read} />
			) : (
				<Frame key={`v${shown}`} read={read} shown={{ version: shown }} />
			)}
		</div>
	);
}

function Player({ read }: { readonly read: Read }) {
	const action = useAction(read);
	const run = useEffectEvent(action.overlap);
	const [url, setUrl] = useState<string>();
	useEffect(() => {
		let current = true;
		void run((ctx) => read.file({ name: "video.mp4" }, ctx)).then((answer) => {
			if (current && answer.kind === "done") setUrl(answer.value.url);
		});
		return () => {
			current = false;
		};
	}, [read]);
	if (url === undefined) return <ErrorLine text={action.error} />;
	return (
		// biome-ignore lint/a11y/useMediaCaption: the video draws its captions into its frames.
		<video className={styles.video} controls data-explainer-video="" playsInline preload="metadata" src={url} />
	);
}

/** A walkthrough: the introduction, then the lessons; a new one shows itself unless the reader went back. */
function Walkthrough(props: {
	readonly newest: VersionRow;
	readonly course: Course;
	readonly read: Read;
	readonly write: Write | undefined;
}) {
	const { newest, course, read, write } = props;
	const { t } = useMessages(messages);
	const action = useAction(read);
	const total = course.lessons.length;
	const [picked, setPicked] = useState<number>();
	const at = picked === undefined || picked > total ? total : picked;
	const lesson = course.lessons.find((one) => one.lesson === at);
	const [sent, setSent] = useState(false);
	const say = async (kind: "start" | "answer" | "ask", text: string) => {
		const answer = await action.run((ctx) =>
			read.say(
				{ kind, text, requestId: crypto.randomUUID(), ...(lesson === undefined ? {} : { lesson: lesson.lesson }) },
				ctx,
			),
		);
		if (answer.kind === "done") setSent(true);
		return answer.kind === "done";
	};
	// Reset when the tutor adds a lesson or a verdict.
	const heard = `${total}:${lesson?.verdict ?? ""}`;
	const [before, setBefore] = useState(heard);
	if (before !== heard) {
		setBefore(heard);
		setSent(false);
	}
	const finished = newest.concepts.filter(({ id }) => course.done.includes(id)).length;
	return (
		<div className={styles.view} data-explainer-view="walkthrough">
			<div className={styles.bar}>
				<Stepper
					at={at}
					go={(to) => setPicked(to === total ? undefined : to)}
					label={at === 0 ? t("introduction") : t("lesson", at, total)}
					least={0}
					most={total}
					newer={t("next")}
					older={t("previous")}
				/>
				<Text className={styles.quiet}>{t("outline", finished, newest.concepts.length)}</Text>
				{write !== undefined && total > 0 && (
					<Button
						density="compact"
						hierarchy="tertiary"
						onClick={() => {
							setPicked(undefined);
							void action.run((ctx) => write.startOver(ctx));
						}}
					>
						{t("startOver")}
					</Button>
				)}
			</div>
			<ol className={styles.outline}>
				{newest.concepts.map(({ id, title }) => (
					<li
						aria-current={lesson?.concept === id ? "step" : undefined}
						data-done={course.done.includes(id)}
						key={id}
					>
						{title}
					</li>
				))}
			</ol>
			<Frame
				key={`${newest.version}:${at}`}
				read={read}
				shown={at === 0 ? { version: newest.version } : { lesson: at }}
			/>
			<div className={styles.answer}>
				{lesson !== undefined && <Asked lesson={lesson} />}
				<ErrorLine text={action.error} />
				{sent && <Text className={styles.quiet}>{t("sent")}</Text>}
				{total === 0 ? (
					<Button
						data-explainer-start=""
						disabled={sent}
						pending={action.pending}
						onClick={() => void say("start", "")}
					>
						{t("start")}
					</Button>
				) : (
					<Reply answering={lesson !== undefined && open(lesson)} key={at} pending={action.pending} say={say} />
				)}
			</div>
		</div>
	);
}

/** Whether a lesson's question takes an answer: none yet, or one that was not right. */
const open = ({ question, answer, verdict }: Lesson) =>
	question !== undefined && (answer === undefined || verdict === "partial" || verdict === "wrong");

function Asked({ lesson: { question, answer, answeredBy, verdict, feedback } }: { readonly lesson: Lesson }) {
	const { t } = useMessages(messages);
	return (
		<>
			{question !== undefined && <Text className={styles.question}>{question}</Text>}
			{answer !== undefined && (
				<Text className={styles.words}>
					{answeredBy}: {answer}
				</Text>
			)}
			{verdict !== undefined && (
				<Text className={styles.words} data-explainer-verdict={verdict}>
					{t(verdict)}. {feedback}
				</Text>
			)}
		</>
	);
}

function Reply(props: {
	readonly answering: boolean;
	readonly pending: boolean;
	readonly say: (kind: "answer" | "ask", text: string) => Promise<boolean>;
}) {
	const { answering, pending, say } = props;
	const { t } = useMessages(messages);
	const [text, setText] = useState("");
	const send = async (kind: "answer" | "ask") => {
		if (await say(kind, text)) setText("");
	};
	const label = t(answering ? "yourAnswer" : "askTutor");
	return (
		<>
			<TextArea
				aria-label={label}
				data-explainer-reply=""
				maxLength={TEXT_MAX}
				onValueChange={setText}
				placeholder={label}
				rows={3}
				value={text}
			/>
			<div className={styles.bar}>
				{answering && (
					<Button disabled={text.trim() === ""} onClick={() => void send("answer")} pending={pending}>
						{t("send")}
					</Button>
				)}
				<Button
					disabled={text.trim() === ""}
					hierarchy={answering ? "tertiary" : "primary"}
					onClick={() => void send("ask")}
					pending={pending}
				>
					{t("askTutor")}
				</Button>
			</div>
		</>
	);
}

/**
 * A page in its sandboxed frame. Its address is good for one load, so a second load (a moved pane reloads its frames)
 * asks for another.
 */
function Frame({ read, shown }: { readonly read: Read; readonly shown: Shown }) {
	const { t } = useMessages(messages);
	const action = useAction(read);
	const run = useEffectEvent(action.overlap);
	const ask = useEffectEvent((ctx: Parameters<Read["frame"]>[1]) => read.frame(shown, ctx));
	const [reload, setReload] = useState(0);
	const [loaded, setLoaded] = useState<{ readonly url: string; readonly loads: number }>();
	// biome-ignore lint/correctness/useExhaustiveDependencies: `reload` asks for a new address.
	useEffect(() => {
		let current = true;
		void run((ctx) => ask(ctx)).then((answer) => {
			if (current && answer.kind === "done") setLoaded({ url: answer.value.url, loads: 0 });
		});
		return () => {
			current = false;
		};
	}, [read, reload]);
	if (action.error !== undefined) return <ErrorLine text={action.error} />;
	if (loaded === undefined) return <div className={styles.frame} />;
	return (
		<iframe
			className={styles.frame}
			data-explainer-frame=""
			key={loaded.url}
			onLoad={() => {
				if (loaded.loads === 0) setLoaded({ ...loaded, loads: 1 });
				else setReload((n) => n + 1);
			}}
			referrerPolicy="no-referrer"
			sandbox="allow-scripts"
			src={loaded.url}
			title={t("frameTitle")}
		/>
	);
}
