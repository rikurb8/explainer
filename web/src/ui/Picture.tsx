import type { Shot } from "../site.ts";
import css from "./Picture.module.css";

/** An example's picture, framed as a sheet on the page. */
export function Picture({ shot, alt, sizes, eager }: { shot: Shot; alt: string; sizes: string; eager?: boolean }) {
	return (
		<img
			className={css.picture}
			src={shot.src}
			srcSet={shot.srcSet}
			sizes={sizes}
			width={shot.width}
			height={shot.height}
			alt={alt}
			loading={eager ? "eager" : "lazy"}
		/>
	);
}
