<script lang="ts">
	import Title from '$lib/components/title.svelte'
	import { getPictureUrl } from '$lib/utils'
	import type { PageData } from './$types'

	interface Props {
		data: PageData
	}

	let { data }: Props = $props()
</script>

<Title title="Foto's per persoon" />

{#if data.users.length === 0}
	<p>Er is nog niemand getagd in een foto</p>
{:else}
	<div class="people">
		{#each data.users as u (u.ldapId)}
			<a href="/fotos/persoon/{u.ldapId}">
				<img src={getPictureUrl(u.profilePicture, 'thumbnail')} alt="" loading="lazy" />
				{u.firstName}
			</a>
		{/each}
	</div>
{/if}

<style lang="scss">
	.people {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
		grid-gap: 1rem;

		margin: 1rem 0;

		a {
			text-align: center;
			overflow-wrap: anywhere;
		}

		img {
			display: block;

			width: 100%;
			max-width: 10rem;
			margin: 0 auto 0.5rem;

			aspect-ratio: 1 / 1;
			object-fit: cover;
			border-radius: 100%;
		}
	}

	.small {
		font-size: small;
	}
</style>
