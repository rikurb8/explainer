// A real session and explainers in it, made by the machine's owner.
import { BACKGROUND_CONTEXT as context, type SessionId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ids, owner, type TestServer, testModelProvider } from "@earendil-works/pi-roam/v1/testing";
import { type PageId, PageKind } from "../src/contract.ts";

export type Place = { readonly workspace: WorkspaceId; readonly session: SessionId };

/** A session whose own agent answers with `script`, one answer per model request. */
export async function sessionWith(server: TestServer, script: readonly string[]): Promise<Place> {
	const by = await owner(server, context);
	const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const provider = await testModelProvider(server, { workspace: pi, by, script }, context);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	const { workspace } = await server.host.root(
		async (ctx) =>
			makeWorkspace(
				await ctx.get(Things, {}),
				SessionWorkspace,
				{ workspace: pi, name: "Course", input: { model }, by: { kind: "person", person: by.person } },
				ctx,
			),
		context,
	);
	return { workspace, session: sessionOf(workspace) };
}

export async function pageIn(server: TestServer, workspace: WorkspaceId, markdown: string): Promise<PageId> {
	const by = await owner(server, context);
	const { thing } = await server.host.root(
		async (ctx) =>
			makeThing(
				await ctx.get(Things, {}),
				PageKind,
				{ workspace, name: "Shown", input: { markdown }, by: { kind: "person", person: by.person } },
				ctx,
			),
		context,
	);
	return thing;
}

/** A project whose new sessions' agents answer with `script`. */
export async function projectWith(server: TestServer, script: readonly string[]): Promise<WorkspaceId> {
	const by = await owner(server, context);
	const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const provider = await testModelProvider(server, { workspace: pi, by, script }, context);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	const { workspace } = await server.host.root(
		async (ctx) =>
			makeWorkspace(
				await ctx.get(Things, {}),
				Project,
				{
					workspace: pi,
					name: "Docs",
					input: { folder: server.home, model },
					by: { kind: "person", person: by.person },
				},
				ctx,
			),
		context,
	);
	return workspace;
}
