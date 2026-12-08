<script lang="ts">
	import { remoteSyncIBS3WithImmich, remoteSyncIB3TagsWithImmich, remoteSyncImmichPeopleWithIBS3 } from '$lib/immich.remote'
	import { toast } from '$lib/notification'
	import type { PageProps } from './$types'

	let { data }: PageProps = $props()

	let errs = $state<string[]>([])

	async function syncButton(type: string) {
		try {
			switch (type) {
				case 'fotos':
					errs = []
					errs = await remoteSyncIBS3WithImmich()
					break
				case 'tags':
					await remoteSyncIB3TagsWithImmich()
					break
				case 'personen':
					errs = []
					errs = await remoteSyncImmichPeopleWithIBS3()
					break
			}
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
	<button onclick={() => syncButton('fotos')}> Syncronizeer Fotos </button>
	<button onclick={() => syncButton('tags')}> Syncronizeer Tags </button>
	<button onclick={() => syncButton('personen')}> Syncronizeer Personen </button>

	{#if errs.length > 0}
		<h2>Fouten ({errs.length})</h2>
		<ul>
			{#each errs as err (err)}
				<li>{err}</li>
			{/each}
		</ul>
	{/if}

	{#each data.data as photo (photo.id)}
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
