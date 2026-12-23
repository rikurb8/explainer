// What the browser tests share. CHROMIUM_BIN names the browser, without it they are skipped; EXPLAINER_SHOTS names a
// folder to keep screenshots in.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import type { OpenedPage } from "@earendil-works/pi-roam/v1/testing";

type Browser = OpenedPage["browser"];

export const chromium = process.env.CHROMIUM_BIN === undefined ? it.skip : it;

/** Waits until `expression` is truthy in the page. */
export async function shows(browser: Browser, expression: string): Promise<void> {
	for (let i = 0; i < 200; i++) {
		if (await browser.evaluate(`Boolean(${expression})`)) return;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	await shot(browser, "failed");
	assert.fail(`never: ${expression}\n${await browser.evaluate("document.body.innerText")}`);
}
export const button = (name: string) =>
	`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "${name}")`;
export const click = async (browser: Browser, name: string) => {
	await shows(browser, `${button(name)} && !${button(name)}.disabled`);
	await browser.evaluate(`${button(name)}.click()`);
};
export async function shot(browser: Browser, name: string): Promise<void> {
	const folder = process.env.EXPLAINER_SHOTS;
	if (folder === undefined) return;
	await new Promise((resolve) => setTimeout(resolve, 1500));
	await browser.screenshot(join(folder, `${name}.png`));
}
