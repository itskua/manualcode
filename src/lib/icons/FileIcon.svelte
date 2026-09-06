<script lang="ts">
	import { getIconForPath } from '$lib/icons/icons';

	let {
		path = '',
		size = 14,
		class: className = '',
		ariaHidden = true
	}: {
		path?: string;
		size?: number;
		class?: string;
		ariaHidden?: boolean;
	} = $props();

	const info = $derived(getIconForPath(path));
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 16 16"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-hidden={ariaHidden}
	aria-label={ariaHidden ? undefined : info.label}
	class="shrink-0 {className}"
	style="color: {info.color};"
>
	{#if info.id === 'html'}
		<!-- HTML < > -->
		<path
			d="M4.5 11.5L1.5 8L4.5 4.5M11.5 4.5L14.5 8L11.5 11.5M9.5 3.5L6.5 12.5"
			stroke="currentColor"
			stroke-width="1.3"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if info.id === 'css'}
		<!-- CSS # -->
		<path
			d="M5.5 2.5L4.5 13.5M11.5 2.5L10.5 13.5M2.5 6H13.5M2.5 10H13.5"
			stroke="currentColor"
			stroke-width="1.3"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if info.id === 'scss'}
		<!-- SCSS { } -->
		<path
			d="M5 3.5C3.5 3.5 3 4.2 3 5.5C3 7 2 7.5 1.5 8C2 8.5 3 9 3 10.5C3 11.8 3.5 12.5 5 12.5M11 3.5C12.5 3.5 13 4.2 13 5.5C13 7 14 7.5 14.5 8C14 8.5 13 9 13 10.5C13 11.8 12.5 12.5 11 12.5"
			stroke="currentColor"
			stroke-width="1.3"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if info.id === 'javascript'}
		<!-- JS Badge -->
		<rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.2" />
		<path
			d="M4.5 9.5V10.8C4.5 11.5 5 12 5.8 12C6.5 12 7 11.5 7 10.8V7.5M9 11.8C9.5 12 10.2 12.2 10.9 12.2C11.8 12.2 12.5 11.7 12.5 10.8C12.5 9.6 11.2 9.2 10.6 8.9C9.8 8.6 9.4 8.3 9.4 7.7C9.4 7.2 9.8 6.8 10.5 6.8C11.1 6.8 11.7 7 12 7.2"
			stroke="currentColor"
			stroke-width="1.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if info.id === 'typescript'}
		<!-- TS Badge -->
		<rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.2" />
		<path
			d="M4 6.5H7.5M5.75 6.5V12M9 11.8C9.5 12 10.2 12.2 10.9 12.2C11.8 12.2 12.5 11.7 12.5 10.8C12.5 9.6 11.2 9.2 10.6 8.9C9.8 8.6 9.4 8.3 9.4 7.7C9.4 7.2 9.8 6.8 10.5 6.8C11.1 6.8 11.7 7 12 7.2"
			stroke="currentColor"
			stroke-width="1.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if info.id === 'jsx' || info.id === 'tsx'}
		<!-- React Atom / Component -->
		<ellipse cx="8" cy="8" rx="6.5" ry="2.6" stroke="currentColor" stroke-width="1.2" transform="rotate(30 8 8)" />
		<ellipse cx="8" cy="8" rx="6.5" ry="2.6" stroke="currentColor" stroke-width="1.2" transform="rotate(-30 8 8)" />
		<circle cx="8" cy="8" r="1.3" fill="currentColor" />
	{:else if info.id === 'svelte'}
		<!-- Svelte S flame curve -->
		<path
			d="M11.5 5.5C11.5 3.5 9.5 2.5 7.5 2.5C5.2 2.5 3.8 3.8 3.8 5.6C3.8 8.2 8.5 7.5 8.5 9.8C8.5 10.8 7.7 11.5 6.5 11.5C4.8 11.5 4.2 10.2 4.2 10.2M11.8 5.8C11.8 5.8 11.2 4.5 9.5 4.5C8.3 4.5 7.5 5.2 7.5 6.2C7.5 8.5 12.2 7.8 12.2 10.4C12.2 12.2 10.8 13.5 8.5 13.5C6.5 13.5 4.5 12.5 4.5 10.5"
			stroke="currentColor"
			stroke-width="1.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if info.id === 'vue'}
		<!-- Vue V -->
		<path d="M1.5 2.5L8 13.5L14.5 2.5H11.5L8 8.5L4.5 2.5H1.5Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
		<path d="M4.5 2.5L8 8.5L11.5 2.5" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
	{:else if info.id === 'json'}
		<!-- JSON { } -->
		<path
			d="M5.5 3H4C3.2 3 2.5 3.7 2.5 4.5V6.5C2.5 7.3 1.8 8 1 8C1.8 8 2.5 8.7 2.5 9.5V11.5C2.5 12.3 3.2 13 4 13H5.5M10.5 3H12C12.8 3 13.5 3.7 13.5 4.5V6.5C13.5 7.3 14.2 8 15 8C14.2 8 13.5 8.7 13.5 9.5V11.5C13.5 12.3 12.8 13 12 13H10.5"
			stroke="currentColor"
			stroke-width="1.2"
			stroke-linecap="round"
		/>
		<circle cx="8" cy="8" r="1" fill="currentColor" />
	{:else if info.id === 'yaml'}
		<!-- YAML sliders -->
		<path d="M3 4H13M3 8H13M3 12H13" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
		<circle cx="6" cy="4" r="1.5" fill="currentColor" />
		<circle cx="10" cy="8" r="1.5" fill="currentColor" />
		<circle cx="5" cy="12" r="1.5" fill="currentColor" />
	{:else if info.id === 'markdown'}
		<!-- Markdown M↓ -->
		<rect x="1.5" y="2.5" width="13" height="11" rx="1.5" stroke="currentColor" stroke-width="1.2" />
		<path d="M3.5 10.5V5.5L5.5 7.5L7.5 5.5V10.5M11.5 5.5V10.5M9.5 8.5L11.5 10.5L13.5 8.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" />
	{:else if info.id === 'python'}
		<!-- Python snakes -->
		<path
			d="M7.5 2C5.5 2 4.5 2.8 4.5 4.2V5.5H8.5V6.8H3.2C2 6.8 1.5 7.8 1.5 9.5C1.5 11.2 2.2 12 3.8 12H4.8V10.8C4.8 9.2 5.8 8.5 7.2 8.5H11.5V7.2C11.5 5.2 10.5 4.5 8.8 4.5H7.5V2Z"
			stroke="currentColor"
			stroke-width="1.1"
			stroke-linejoin="round"
		/>
		<path
			d="M8.5 14C10.5 14 11.5 13.2 11.5 11.8V10.5H7.5V9.2H12.8C14 9.2 14.5 8.2 14.5 6.5C14.5 4.8 13.8 4 12.2 4H11.2V5.2C11.2 6.8 10.2 7.5 8.8 7.5H4.5V8.8C4.5 10.8 5.5 11.5 7.2 11.5H8.5V14Z"
			stroke="currentColor"
			stroke-width="1.1"
			stroke-linejoin="round"
		/>
		<circle cx="5.5" cy="3.5" r="0.75" fill="currentColor" />
		<circle cx="10.5" cy="12.5" r="0.75" fill="currentColor" />
	{:else if info.id === 'rust'}
		<!-- Rust Gear -->
		<circle cx="8" cy="8" r="3.2" stroke="currentColor" stroke-width="1.2" />
		<circle cx="8" cy="8" r="1.3" fill="currentColor" />
		<path
			d="M8 1.8V3.2M8 12.8V14.2M1.8 8H3.2M12.8 8H14.2M3.6 3.6L4.6 4.6M11.4 11.4L12.4 12.4M3.6 12.4L4.6 11.4M11.4 4.6L12.4 3.6"
			stroke="currentColor"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
	{:else if info.id === 'go'}
		<!-- Go -->
		<path
			d="M2.5 8C2.5 5.5 4 4 6.5 4C8.5 4 9.5 5 9.5 6H7.2C7 5.5 6.8 5.2 6.3 5.2C5.3 5.2 4.7 6.2 4.7 8C4.7 9.8 5.3 10.8 6.3 10.8C7 10.8 7.3 10.2 7.3 9.5H6.2V8.3H9.5V11.5C8.8 11.8 7.8 12 6.5 12C4 12 2.5 10.5 2.5 8ZM10.5 8C10.5 5.8 11.8 4 13.8 4C15.8 4 17.1 5.8 17.1 8C17.1 10.2 15.8 12 13.8 12C11.8 12 10.5 10.2 10.5 8ZM12.7 8C12.7 9.6 13.1 10.8 13.8 10.8C14.5 10.8 14.9 9.6 14.9 8C14.9 6.4 14.5 5.2 13.8 5.2C13.1 5.2 12.7 6.4 12.7 8Z"
			fill="currentColor"
		/>
	{:else if info.id === 'cpp' || info.id === 'c'}
		<!-- C / C++ -->
		<path
			d="M8.5 4.5C7.8 3.8 6.8 3.5 5.5 3.5C3.2 3.5 1.5 5.2 1.5 8C1.5 10.8 3.2 12.5 5.5 12.5C6.8 12.5 7.8 12.2 8.5 11.5"
			stroke="currentColor"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		{#if info.id === 'cpp'}
			<path d="M10 6.5V9.5M8.5 8H11.5M14 6.5V9.5M12.5 8H15.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" />
		{/if}
	{:else if info.id === 'java'}
		<!-- Java Coffee Cup -->
		<path d="M3.5 7.5H11C11 11 8.5 12.5 6.5 12.5C4.5 12.5 3.5 11 3.5 7.5Z" stroke="currentColor" stroke-width="1.2" />
		<path d="M11 8.5H12.5C13.3 8.5 14 9.2 14 10C14 10.8 13.3 11.5 12.5 11.5H10.5" stroke="currentColor" stroke-width="1.1" />
		<path d="M2.5 13.5H13" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
		<path d="M5.5 2.5C6 3.5 5 4.5 5.5 5.5M8.5 2C9 3 8 4 8.5 5M11.5 2.5C12 3.5 11 4.5 11.5 5.5" stroke="currentColor" stroke-width="1" stroke-linecap="round" />
	{:else if info.id === 'php'}
		<!-- PHP text/badge -->
		<rect x="1.5" y="4" width="13" height="8" rx="2" stroke="currentColor" stroke-width="1.2" />
		<path d="M4 6.5H5.8C6.3 6.5 6.8 6.8 6.8 7.3C6.8 7.8 6.3 8.2 5.8 8.2H4V9.5M5.8 8.2H4M8 6.5V9.5M8 8H10M10 6.5V9.5M12 6.5H13.8C14.3 6.5 14.8 6.8 14.8 7.3C14.8 7.8 14.3 8.2 13.8 8.2H12V9.5M13.8 8.2H12" stroke="currentColor" stroke-width="1" stroke-linecap="round" />
	{:else if info.id === 'sql'}
		<!-- SQL Database -->
		<ellipse cx="8" cy="4" rx="5.5" ry="2" stroke="currentColor" stroke-width="1.2" />
		<path d="M2.5 4V8C2.5 9.1 5 10 8 10C11 10 13.5 9.1 13.5 8V4M2.5 8V12C2.5 13.1 5 14 8 14C11 14 13.5 13.1 13.5 12V8" stroke="currentColor" stroke-width="1.2" />
	{:else if info.id === 'shell'}
		<!-- Shell Terminal >_ -->
		<rect x="1.5" y="2.5" width="13" height="11" rx="1.5" stroke="currentColor" stroke-width="1.2" />
		<path d="M4 6L6.5 8L4 10M8 10H11.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
	{:else if info.id === 'git'}
		<!-- Git Branch -->
		<circle cx="4.5" cy="4.5" r="1.8" stroke="currentColor" stroke-width="1.2" />
		<circle cx="4.5" cy="11.5" r="1.8" stroke="currentColor" stroke-width="1.2" />
		<circle cx="11.5" cy="6.5" r="1.8" stroke="currentColor" stroke-width="1.2" />
		<path d="M4.5 6.3V9.7M4.5 8C7 8 8 6.5 9.7 6.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
	{:else if info.id === 'docker'}
		<!-- Docker Whale -->
		<path
			d="M1 9.5C2 7.5 4.5 7.5 5.5 9.5C6.5 7.5 9 7.5 10 9.5C11 7.5 13.5 7.5 14.5 9.5C15.5 11.5 14 13.5 10 13.5C5 13.5 2 13 1 9.5ZM12.5 7V8.5M14 6C14.5 6 15 6.5 15 7.5"
			stroke="currentColor"
			stroke-width="1.1"
			stroke-linecap="round"
		/>
		<rect x="4" y="4.5" width="2" height="1.8" stroke="currentColor" stroke-width="1" />
		<rect x="6.8" y="4.5" width="2" height="1.8" stroke="currentColor" stroke-width="1" />
		<rect x="6.8" y="2" width="2" height="1.8" stroke="currentColor" stroke-width="1" />
	{:else if info.id === 'config'}
		<!-- Config / Gear / Sliders -->
		<circle cx="8" cy="8" r="2.2" stroke="currentColor" stroke-width="1.2" />
		<path
			d="M8 2V3.5M8 12.5V14M2 8H3.5M12.5 8H14M3.8 3.8L4.9 4.9M11.1 11.1L12.2 12.2M3.8 12.2L4.9 11.1M11.1 4.9L12.2 3.8"
			stroke="currentColor"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
	{:else if info.id === 'image' || info.id === 'svg'}
		<!-- Image / Picture -->
		<rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" stroke-width="1.2" />
		<circle cx="5.5" cy="5.5" r="1.2" fill="currentColor" />
		<path d="M13.5 10.5L10 7L4 13M9.5 11L11.5 9L13.5 11" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
	{:else if info.id === 'font'}
		<!-- Font Aa -->
		<path d="M2.5 12.5L5.5 4.5L8.5 12.5M3.5 10H7.5M10.5 8C10.5 7.2 11.2 6.5 12 6.5C12.8 6.5 13.5 7.2 13.5 8V12.5M13.5 9.5C13 9 12 8.8 11.2 9.2C10.6 9.6 10.5 10.5 10.8 11.2C11.2 11.8 12.2 12 12.8 11.6C13.2 11.3 13.5 10.8 13.5 10.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
	{:else if info.id === 'audio'}
		<!-- Audio Note -->
		<circle cx="5" cy="11.5" r="2" stroke="currentColor" stroke-width="1.2" />
		<path d="M7 11.5V3.5L13 2V10M7 6L13 4.5M13 10C13 11.1 12.1 12 11 12C9.9 12 9 11.1 9 10C9 8.9 9.9 8 11 8C12.1 8 13 8.9 13 10Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
	{:else if info.id === 'video'}
		<!-- Video Camera -->
		<rect x="2" y="4" width="8" height="8" rx="1.5" stroke="currentColor" stroke-width="1.2" />
		<path d="M10 6.5L14 4.5V11.5L10 9.5" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
	{:else if info.id === 'pdf'}
		<!-- PDF Page -->
		<path d="M3 2.5C3 1.9 3.5 1.5 4.1 1.5H9.5L13.5 5.5V13.5C13.5 14.1 13 14.5 12.4 14.5H4.1C3.5 14.5 3 14.1 3 13.5V2.5Z" stroke="currentColor" stroke-width="1.2" />
		<path d="M9 1.5V6H13.5M5 9H11M5 11.5H9" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" />
	{:else if info.id === 'text'}
		<!-- Text Document -->
		<path d="M3 2.5C3 1.9 3.5 1.5 4.1 1.5H9.5L13.5 5.5V13.5C13.5 14.1 13 14.5 12.4 14.5H4.1C3.5 14.5 3 14.1 3 13.5V2.5Z" stroke="currentColor" stroke-width="1.2" />
		<path d="M9 1.5V6H13.5M5.5 8H10.5M5.5 10.5H9.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" />
	{:else}
		<!-- Default File -->
		<path d="M3 2.5C3 1.9 3.5 1.5 4.1 1.5H9.5L13.5 5.5V13.5C13.5 14.1 13 14.5 12.4 14.5H4.1C3.5 14.5 3 14.1 3 13.5V2.5Z" stroke="currentColor" stroke-width="1.2" />
		<path d="M9 1.5V6H13.5" stroke="currentColor" stroke-width="1.2" />
	{/if}
</svg>
