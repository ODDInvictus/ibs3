<script lang="ts">
	import PhotoGallery from '$lib/components/photo-gallery.svelte'
	import Title from '$lib/components/title.svelte'
	import type { PageData } from './$types'

	interface Props {
		data: PageData
	}

	let { data }: Props = $props()
</script>

{#if !data.person}
	<Title title="Persoon niet gevonden" />
{:else}
	<Title title="Foto's van {data.person.firstName}" underTitle="Tip: Klik op een foto om hem te vergroten" />

	{#if data.photos.length === 0}
		<p>Er zijn nog geen foto's met {data.person.firstName}</p>
	{:else}
		<PhotoGallery photos={data.photos} />
	{/if}
{/if}
