<script lang="ts">
	import type { ImmichPerson } from '$lib/server/prisma/browser'
	import { onMount } from 'svelte'

	type Props = {
		onclick: () => void
		src: string
		alt: string
		people: ImmichPerson[]
	}

	let { onclick, src, alt, people }: Props = $props()

	$effect(() => {
		for (const person of people) {
			console.log(person)
		}
	})
</script>

<div class="photo-faces" {onclick}>
	<canvas class="overlay" />
	<img {src} {alt} />
</div>

<style lang="scss">
	.overlay {
	}

	.photo-faces {
		img {
			max-width: 100%;
			max-height: calc(100vh - var(--topbar-height) - 10rem);
		}
	}
</style>
