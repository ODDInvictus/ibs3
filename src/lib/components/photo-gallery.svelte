<script lang="ts">
	import { imagePreview } from '$lib/imagePreviewStore'
	import { getPictureUrl } from '$lib/utils'

	interface Props {
		photos: { id: number; description: string | null; file: { filename: string } }[]
	}

	let { photos }: Props = $props()
</script>

<div class="gallery">
	{#each photos as photo (photo.id)}
		<figure class="photo">
			<img
				src={getPictureUrl(photo.file.filename, 'thumbnail')}
				alt={photo.description}
				onclick={() => imagePreview({ image: getPictureUrl(photo.file.filename, 'normal') })} />
			<figcaption>
				<a href="/fotos/{photo.id}">{photo.description ?? 'Info'}</a>
			</figcaption>
		</figure>
	{/each}
</div>

<style lang="scss">
	.gallery {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		grid-gap: 1rem;
	}

	.photo {
		img {
			width: 100%;
			object-fit: cover;
			aspect-ratio: 1 / 1;
		}
	}

	@media (max-width: 600px) {
		.gallery {
			grid-template-columns: repeat(2, 1fr);
		}
	}
</style>
