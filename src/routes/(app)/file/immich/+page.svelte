<script lang="ts">
	import { imagePreview } from '$lib/imagePreviewStore'
	import { getAssetBlob, syncIBS3WithImmich } from '$lib/immich.remote'
	import { toast } from '$lib/notification'
	import type { PageProps } from './$types'

	let { data }: PageProps = $props()

	async function syncButton() {
		try {
			await syncIBS3WithImmich()
		} catch (err) {
			console.error(err)
			toast({
				type: 'danger',
				title: 'Oei',
				message: err.body.message,
			})
		}
	}
</script>

<div>
	<button onclick={() => syncButton()}> Syncronizeer met Immich </button>

	{#each data.data as photo}
		<p>{photo.id}</p>
	{/each}

	<!-- {#each data.data as asset}
		{@const blob = await getAssetBlob(asset.id)}
		<img
			onclick={() => imagePreview({ image: blob })}
			src={blob}
			alt="⏳" />
		<table>
			<thead>
				<tr>
					<th>Key</th>
					<th>Value</th>
				</tr>
			</thead>
			<tbody>
				{#each Object.entries(asset) as d}
					<tr>
						<td>{d[0]}</td>
						<td>{JSON.stringify(d[1])}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<br />
	{/each} -->
</div>

<style lang="scss">
	img {
		max-width: 400px;
	}
</style>
