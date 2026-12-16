// Bundled so neither renderer substitutes or downloads a typeface.
export const fonts = [['Inter', 400], ['Inter', 600], ['Inter', 700], ['JetBrains Mono', 400], ['JetBrains Mono', 700]]
  .map(([family, weight]) => { const slug = family.toLowerCase().replace(' ', '-'); return { family, weight, slug, file: `${slug}-${weight}.woff2` }; });
