import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type * as Preset from '@docusaurus/preset-classic'
import type { Config } from '@docusaurus/types'
import {
	footerAbout,
	footerCopyright,
	GITHUB_PROFILE,
	projectFamilyItems,
	versionChip,
} from '@rtorcato/shared-docs'
import { fetchMonthlyDownloads } from '@rtorcato/shared-docs/npm'
import { themes as prismThemes } from 'prism-react-renderer'
import { packageDescriptions, packageSubpaths, publishablePackages } from './publishablePackages'

// One typedoc plugin instance per @rtorcato/api-common subpath. Each reads the
// subpath's `src` directly (no build needed) and writes a single Markdown page at
// docs/api/<slug>/index.md, which sidebars.ts links to by doc id. Derived from
// packages/api-common/subpaths.json so a new subpath gets a page automatically.
const PACKAGES = publishablePackages

// The @rtorcato open-source family. Surfaced as a navbar "Projects" dropdown
// (Docusaurus renders navbar items in the mobile menu too) and in the footer,
// so every sibling site cross-links to the rest. Single source of truth lives
// in @rtorcato/shared-docs — edit the family there, every sibling site follows.
const PROJECT_FAMILY = projectFamilyItems()

// Each instance gets a generated tsconfig whose `files` is just that subpath's
// entry point. TypeScript then loads only the modules (and peer types) that
// subpath imports, instead of the whole package 37 times over, which runs the
// docs build out of memory. Written to .typedoc/ (gitignored) on config load.
const typedocTsconfigDir = resolve(__dirname, '.typedoc')
mkdirSync(typedocTsconfigDir, { recursive: true })
const typedocTsconfig = (pkg: string) => {
	const path = resolve(typedocTsconfigDir, `${pkg}.json`)
	const tsconfig = {
		extends: '../../../packages/api-common/tsconfig.json',
		compilerOptions: { rootDir: '../../../packages/api-common/src' },
		include: [],
		files: [`../../../packages/api-common/src/${packageSubpaths[pkg]}/index.ts`],
	}
	writeFileSync(path, `${JSON.stringify(tsconfig, null, '\t')}\n`)
	return path
}

// The published package's version, for the navbar chip and the intro's meta pills.
const { version: PACKAGE_VERSION } = JSON.parse(
	readFileSync(new URL('../../packages/api-common/package.json', import.meta.url), 'utf8')
) as { version: string }

// The html-valued helpers (version chip, footer about) bypass Docusaurus's link
// rewriting, so they need the base URL spelled out.
const BASE_URL = '/api-common/'

const typedocPlugins = PACKAGES.map((pkg) => [
	'docusaurus-plugin-typedoc',
	{
		id: pkg,
		entryPoints: [`../../packages/api-common/src/${packageSubpaths[pkg]}/index.ts`],
		tsconfig: typedocTsconfig(pkg),
		// The packages target the esnext lib and typecheck on their own
		// toolchain; the docs workspace pins an older TS. Skip TypeDoc's
		// redundant semantic check (matches the browser-common docs setup).
		skipErrorChecking: true,
		out: `docs/api/${pkg}`,
		readme: 'none',
		includeVersion: true,
		excludePrivate: true,
		excludeInternal: true,
		excludeExternals: true,
		sort: ['source-order'],
		outputFileStrategy: 'modules',
		// Stamp the package.json description onto the generated page's
		// frontmatter so the /docs/api index cards describe each package
		// (instead of TypeDoc's generic "Interfaces"/"Classes" fallback).
		plugin: [
			'typedoc-plugin-markdown',
			'typedoc-plugin-frontmatter',
			// Local: moves each function's `#### Example` above Parameters/Returns.
			`${__dirname}/typedoc-plugin-reorder-example.mjs`,
		],
		frontmatterGlobals: { description: packageDescriptions[pkg] },
	},
])

const config = async (): Promise<Config> => ({
	title: 'api-common',
	tagline:
		'Reusable, framework-agnostic building blocks for Node.js APIs — HTTP error classes plus Express and Hono middleware.',
	favicon: 'img/favicon.svg',

	url: 'https://docs.torcato.dev',
	baseUrl: BASE_URL,

	organizationName: 'rtorcato',
	projectName: 'api-common',

	// Build-time npm figure for the intro's downloads pill; null (pill hidden) on any failure.
	customFields: {
		version: PACKAGE_VERSION,
		downloads: await fetchMonthlyDownloads('@rtorcato/api-common'),
	},

	onBrokenLinks: 'warn',

	markdown: {
		format: 'detect',
		hooks: {
			onBrokenMarkdownLinks: 'warn',
		},
	},

	i18n: {
		defaultLocale: 'en',
		locales: ['en'],
	},

	headTags: [
		{
			// Docusaurus emits only the `favicon` link on its own. headTags are
			// raw — the baseUrl prefix is NOT added, so it is hardcoded here.
			tagName: 'link',
			attributes: {
				rel: 'apple-touch-icon',
				sizes: '512x512',
				href: '/api-common/img/favicon-512.png',
			},
		},
		{
			tagName: 'link',
			attributes: { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
		},
		{
			tagName: 'link',
			attributes: {
				rel: 'preconnect',
				href: 'https://fonts.gstatic.com',
				crossorigin: 'anonymous',
			},
		},
	],

	presets: [
		[
			'classic',
			{
				docs: {
					sidebarPath: './sidebars.ts',
					showLastUpdateTime: true,
					// Marketing landing (src/pages/index.tsx) owns '/'; docs live at '/docs'.
					routeBasePath: '/docs',
					editUrl: 'https://github.com/rtorcato/api-common/edit/main/apps/docs/',
				},
				blog: false,
				theme: {
					customCss: './src/css/custom.css',
				},
			} satisfies Preset.Options,
		],
	],

	plugins: [
		...typedocPlugins,
		// `torcato.dev /` navbar breadcrumb + `← torcato.dev` drawer row. The footer
		// row comes from footerCopyright() below.
		'@rtorcato/shared-docs/docusaurus',
		[
			'@easyops-cn/docusaurus-search-local',
			{
				hashed: true,
				indexDocs: true,
				indexBlog: false,
				docsRouteBasePath: '/docs',
				highlightSearchTermsOnTargetPage: true,
				searchBarShortcutHint: false,
			},
		],
	] as Config['plugins'],

	themeConfig: {
		// og:image / twitter:image. Must live in themeConfig — a top-level
		// `image` fails config validation. Resolved against url + baseUrl.
		image: 'img/social-card.png',
		colorMode: {
			defaultMode: 'dark',
			respectPrefersColorScheme: true,
		},
		navbar: {
			title: 'api-common',
			logo: {
				alt: 'api-common',
				src: 'img/logo.svg',
				srcDark: 'img/logo-dark.svg',
				width: 26,
				height: 26,
			},
			items: [
				{ to: '/docs', position: 'left', label: 'Docs' },
				{ to: '/docs/api', position: 'left', label: 'API' },
				{
					type: 'dropdown',
					label: 'Projects',
					position: 'left',
					items: [{ label: 'All on GitHub →', href: GITHUB_PROFILE }, ...PROJECT_FAMILY],
				},
				{
					type: 'html',
					position: 'right',
					value: versionChip(PACKAGE_VERSION, `${BASE_URL}docs/changelog`),
				},
				{
					href: 'https://github.com/rtorcato/api-common',
					label: 'GitHub',
					position: 'right',
				},
				{
					href: 'https://www.npmjs.com/package/@rtorcato/api-common',
					label: 'npm',
					position: 'right',
				},
			],
		},
		footer: {
			style: 'dark',
			links: [
				{
					className: 'jt-footer-about',
					items: [
						{
							html: footerAbout({
								name: 'api-common',
								description:
									'Reusable, framework-agnostic building blocks for Node.js APIs — HTTP error classes plus Express and Hono middleware.',
								logo: `${BASE_URL}img/logo-dark.svg`,
							}),
						},
					],
				},
				{
					title: 'Documentation',
					items: [
						{ label: 'Installation', to: '/docs/guides/installation' },
						{ label: 'Express middleware', to: '/docs/guides/express' },
						{ label: 'Hono middleware', to: '/docs/guides/hono' },
						{ label: 'API reference', to: '/docs/api' },
						{ label: 'Examples', to: '/docs/examples' },
					],
				},
				{
					title: 'Resources',
					items: [
						{ label: 'GitHub', href: 'https://github.com/rtorcato/api-common' },
						{ label: 'npm', href: 'https://www.npmjs.com/package/@rtorcato/api-common' },
						{ label: 'Changelog', to: '/docs/changelog' },
						{ label: 'Issues', href: 'https://github.com/rtorcato/api-common/issues' },
						{
							label: 'License (MIT)',
							href: 'https://github.com/rtorcato/api-common/blob/main/LICENSE',
						},
					],
				},
				{
					title: 'Projects',
					className: 'jt-footer-projects',
					items: PROJECT_FAMILY,
				},
			],
			copyright: footerCopyright(),
		},
		// `theme` is the LIGHT-mode Prism theme, `darkTheme` the dark one (#208).
		prism: {
			theme: prismThemes.vsLight,
			darkTheme: prismThemes.vsDark,
			additionalLanguages: ['bash', 'json', 'typescript'],
		},
	} satisfies Preset.ThemeConfig,
})

export default config
