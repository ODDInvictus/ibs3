import { getAlbumInfo, getAllAlbums, getAssetMetadata, getPerson, init, searchAssets, uploadAsset, viewAsset } from '@immich/sdk'
import db from '$lib/server/db'
import { readPhotoByFilename } from './disk'

function checkEnv() {
	const baseUrl = process.env.IMMICH_URL
	const apiKey = process.env.IMMICH_API_KEY

	if (!baseUrl || !apiKey) {
		log('IMMICH_URL or IMMICH_API_KEY unset, immich integration not initializing')
		throw new Error('Immich niet geinitialiseerd')
	}
}

export async function initImmich() {
	const baseUrl = process.env.IMMICH_URL
	const apiKey = process.env.IMMICH_API_KEY

	if (!baseUrl || !apiKey) {
		log('IMMICH_URL or IMMICH_API_KEY unset, immich integration not initializing')
		return
	}

	log('initializing')
	init({ baseUrl, apiKey })
}

export async function uploadPhotoToImmich() {
	checkEnv()
}

export async function getNonSyncedImmichPhotos() {
	return await db.photo.findMany({
		where: {
			immichAssetId: null,
		},
		include: {
			file: true,
			uploader: true,
		},
	})
}

// Alle fotos uploaded naar Immich
// Alle person data naar ibs3

export async function syncIbs3WithImmich() {
	checkEnv()

	log('Starting sync with immich')

	// Now loop through all known photos within IBS that are not in immich

	for (const photo of await getNonSyncedImmichPhotos()) {
		// console.log(photo)

		const file = await readPhotoByFilename(photo.file.filename, 'original')

		if (!file) {
			log(`Could not find file for photo ${photo.id}`)
			continue
		}

		// console.log(file)
		// break
		//TODO
		uploadAsset({
			assetMediaCreateDto: {
				assetData: file,
				filename: photo.file.filename,
				deviceAssetId: `ibs3-${photo.uploader?.ldapId ?? 'null'}-${photo.id}`,
				deviceId: 'ibs3',
				fileCreatedAt: '', // ibs photo datum
				fileModifiedAt: '', // ibs upload datum?
			},
		})
	}
	// uploadAsset({
	// })
}

export async function getAssetsInAlbum(albumId: string) {
	checkEnv()

	const filter = {
		metadataSearchDto: {
			filter: {
				albumIds: {
					all: [albumId],
				},
			},
		},
	}

	const assets = []

	let data = await searchAssets(filter)

	while (data.assets.nextCursor) {
		assets.push(...data.assets.items)
		data = await searchAssets({
			...filter,
			metadataSearchDto: {
				cursor: data.assets.nextCursor,
			},
		})
	}

	assets.push(...data.assets.items)

	return assets
}

function log(...objects: any[]) {
	const date = new Date(Date.now())
	console.log(`[Immich][${date.toLocaleDateString('nl')} ${date.toLocaleTimeString('nl')}]`, ...objects)
}
