import { type MouseEvent, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	window.addEventListener("popstate", listener);
	return () => {
		listeners.delete(listener);
		window.removeEventListener("popstate", listener);
	};
};

export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);

/** Follows a link inside the page; one opened in a new tab goes its own way. */
export function onLink(event: MouseEvent) {
	const link = (event.currentTarget as HTMLElement).closest("a");
	if (link === null || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	event.preventDefault();
	history.pushState(null, "", link.href);
	for (const listener of listeners) listener();
}
