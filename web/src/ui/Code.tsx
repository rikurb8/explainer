import { CodeSnippet, CopyButton } from "@earendil-works/elanor-react";

/** A command or a file to copy. */
export function Code({ children, label = "Copy" }: { children: string; label?: string }) {
	return (
		<CodeSnippet fade actions={<CopyButton value={children} aria-label={label} />}>
			{children}
		</CodeSnippet>
	);
}
