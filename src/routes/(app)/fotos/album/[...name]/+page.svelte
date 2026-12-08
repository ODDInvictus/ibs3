<script lang="ts">
	import PhotoGallery from '$lib/components/photo-gallery.svelte'
	import Title from '$lib/components/title.svelte'
	import type { PageData } from './$types'

	interface Props {
		data: PageData
	}

	let { data }: Props = $props()
</script>

{#if !data.type}
	<Title title="Album niet gevonden" />
{:else}
	<Title markdown title="{data.title} - Album" underTitle="Tip: Klik op een foto om hem te vergroten" />
	{@const photos = (data.type === 'activity' ? data.activity?.photos : data.photos) ?? []}

	{#if photos.length === 0}
		<p>Er zijn nog geen foto's in dit album</p>
	{:else}
		<PhotoGallery {photos} />
	{/if}
{/if}
