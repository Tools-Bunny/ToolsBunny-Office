/** Static export: `next build` writes plain files to ./out, which Cloudflare Pages serves. No server needed. */
export default { output: 'export', images: { unoptimized: true }, trailingSlash: true, poweredByHeader: false };
