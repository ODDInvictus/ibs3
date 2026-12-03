import { command, query } from '$app/server'
import { downloadAsset, viewAsset } from '@immich/sdk'
import z from 'zod'
import { getRequestEvent } from '$app/server'
import { error } from '@sveltejs/kit'
import { syncIbs3WithImmich } from './server/files/immich'

export const getAssetBlob = query(z.string(), async (assetId: string): Promise<string> => {
	const blob = await downloadAsset({ id: assetId })

	// downloadAsset()
	const base64 = Buffer.from(await blob.arrayBuffer()).toString('base64')
	return `data:${blob.type};base64,${base64}`
})

export const syncIBS3WithImmich = command(async (): Promise<void> => {
	const { locals } = getRequestEvent()

	if (locals.user.id !== 1) {
		throw error(503, 'Jij bent niet Niels')
	}

	await syncIbs3WithImmich()
})
