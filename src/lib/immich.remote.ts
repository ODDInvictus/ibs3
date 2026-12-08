import { command, query } from '$app/server'
import { downloadAsset, isHttpError } from '@immich/sdk'
import z from 'zod'
import { getRequestEvent } from '$app/server'
import { error } from '@sveltejs/kit'
import { syncIbs3WithImmich, syncIB3TagsWithImmich, syncImmichPeopleWithIbs3 } from './server/files/immich'

export const getAssetBlob = query(z.string(), async (assetId: string): Promise<string> => {
	const blob = await downloadAsset({ id: assetId })

	// downloadAsset()
	const base64 = Buffer.from(await blob.arrayBuffer()).toString('base64')
	return `data:${blob.type};base64,${base64}`
})

export const remoteSyncIBS3WithImmich = command(async (): Promise<string[]> => {
	const { locals } = getRequestEvent()

	if (locals.user.id !== 1) {
		throw error(503, 'Jij bent niet Niels')
	}

	const errs = await syncIbs3WithImmich()

	// Error objects can't be sent to the client, so only send the messages
	return errs.map(err => String((isHttpError(err) && err.data?.message) || err.message))
})

export const remoteSyncIB3TagsWithImmich = command(async (): Promise<void> => {
	const { locals } = getRequestEvent()

	if (locals.user.id !== 1) {
		throw error(503, 'Jij bent niet Niels')
	}

	await syncIB3TagsWithImmich()
})

export const remoteSyncImmichPeopleWithIBS3 = command(async (): Promise<string[]> => {
	const { locals } = getRequestEvent()

	if (locals.user.id !== 1) {
		throw error(503, 'Jij bent niet Niels')
	}

	return await syncImmichPeopleWithIbs3()
})
