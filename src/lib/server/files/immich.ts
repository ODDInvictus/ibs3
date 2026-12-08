import {
	isHttpError,
	addAssetsToAlbum,
	AssetVisibility,
	BulkIdErrorReason,
	bulkTagAssets,
	getAllAlbums,
	getAllPeople,
	getAssetMetadata,
	getFaces,
	getPerson,
	init,
	searchAssets,
	updateAsset,
	updateAssetMetadata,
	updateBulkAssetMetadata,
	uploadAsset,
	upsertTags,
	viewAsset,
	type AssetFaceResponseDto,
	type AssetResponseDto,
	type PersonResponseDto,
} from '@immich/sdk'
import db from '$lib/server/db'
import { readPhotoByFilename } from './disk'
import { Setting, settings } from '../settings'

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
		select: {
			id: true,
			createdAt: true,
			file: {
				select: {
					filename: true,
				},
			},
			uploader: {
				select: {
					ldapId: true,
				},
			},
			activityPhotos: {
				select: {
					id: true,
					name: true,
				},
			},
			description: true,
			tags: {
				select: {
					photoTag: {
						select: {
							name: true,
						},
					},
				},
			},
		},
	})
}

export async function syncIbs3WithImmich(): Promise<Array<Error>> {
	checkEnv()

	log('Starting sync with immich')

	const albumId = settings.getOrSkError(Setting.IMMICH_ALBUM_ID)

	// Now loop through all known photos within IBS that are not in immich

	const errs: Array<Error> = []

	for (const photo of await getNonSyncedImmichPhotos()) {
		// console.log(photo)

		const file = await readPhotoByFilename(photo.file.filename, 'original')

		if (!file) {
			log(`Could not find file for photo ${photo.id}`)
			continue
		}

		try {
			log(`Trying to sync photo ${photo.id} with Immich`)
			const f = new File([file], photo.file.filename)

			const res = await uploadAsset({
				//TODO duration als video
				assetMediaCreateDto: {
					assetData: f,
					filename: photo.file.filename,
					visibility: AssetVisibility.Timeline,
					fileCreatedAt: photo.createdAt.toISOString(), // ibs photo datum
					fileModifiedAt: photo.createdAt.toISOString(), // ibs upload datum?
				},
			})

			let description = ``

			if (photo.description) description += photo.description + '\n'
			if (photo.activityPhotos) description += `Activiteit ${photo.activityPhotos?.name} (${photo.activityPhotos?.id})`
			if (photo.uploader) description += `Geupload door ${photo.uploader.ldapId}`

			await updateAsset({
				id: res.id,
				updateAssetDto: {
					description: description,
					visibility: AssetVisibility.Timeline,
				},
			})

			const [albumResult] = await addAssetsToAlbum({
				id: albumId,
				bulkIdsDto: { ids: [res.id] },
			})

			// Duplicate means the asset was already in the album
			if (!albumResult.success && albumResult.error !== BulkIdErrorReason.Duplicate) {
				throw new Error(`Could not add asset ${res.id} to album: ${albumResult.error}`)
			}

			// Creates missing tags, returns existing ones
			const tags = await upsertTags({
				tagUpsertDto: {
					tags: ['IBS3', ...photo.tags.map(t => t.photoTag.name)],
				},
			})

			await bulkTagAssets({
				tagBulkAssetsDto: {
					assetIds: [res.id],
					tagIds: tags.map(t => t.id),
				},
			})

			// Only mark as synced once everything succeeded, so failures are retried next sync
			await db.photo.update({
				where: {
					id: photo.id,
				},
				data: {
					immichAssetId: res.id,
					immichInAlbum: true,
				},
			})

			log('Success')
		} catch (err) {
			log(`failed uploading photo ${photo.id}`)
			log(err)
			errs.push(err as Error)
		}
	}

	return errs
}

export async function syncIB3TagsWithImmich() {
	checkEnv()

	const photos = await db.photo.findMany({
		where: {
			immichAssetId: { not: null },
		},
		select: {
			immichAssetId: true,
			tags: {
				select: {
					photoTag: {
						select: { name: true },
					},
				},
			},
		},
	})

	// Group by tag, so we need a few requests per tag instead of per photo
	const assetIdsByTag = new Map<string, Set<string>>()

	for (const photo of photos) {
		for (const name of ['IBS3', ...photo.tags.map(t => t.photoTag.name)]) {
			const assetIds = assetIdsByTag.get(name) ?? new Set<string>()
			assetIds.add(photo.immichAssetId!)
			assetIdsByTag.set(name, assetIds)
		}
	}

	for (const [name, assetIds] of assetIdsByTag) {
		// Creates the tag if missing, returns the existing one otherwise
		const tags = await upsertTags({
			tagUpsertDto: { tags: [name] },
		})

		for (const ids of chunk([...assetIds], BATCH_SIZE)) {
			await bulkTagAssets({
				tagBulkAssetsDto: {
					assetIds: ids,
					tagIds: tags.map(t => t.id),
				},
			})
		}
	}
}

async function getAllImmichPeople() {
	const people: PersonResponseDto[] = []

	for (let page = 1; ; page++) {
		const res = await getAllPeople({ withHidden: true, page, size: 1000 })
		people.push(...res.people)
		if (!res.hasNextPage) return people
	}
}

function normalizeName(name: string | null) {
	return name?.trim().toLowerCase() ?? ''
}

/**
 * Links Immich people to users. A stored User.immichPersonId always wins, users without a (valid) one
 * are matched by first name or nickname. Only unambiguous matches are linked.
 */
async function linkImmichPeople() {
	const people = await getAllImmichPeople()
	// Inactive users are in (old) photos too
	const users = await db.user.findMany({
		select: { id: true, firstName: true, nickname: true, immichPersonId: true },
	})

	const userIdByPersonId = new Map<string, number>()
	for (const user of users) {
		if (user.immichPersonId) userIdByPersonId.set(user.immichPersonId, user.id)
	}

	const existingPersonIds = new Set(people.map(p => p.id))

	const matches = people
		.filter(person => normalizeName(person.name) && !userIdByPersonId.has(person.id))
		.map(person => {
			const name = normalizeName(person.name)
			return { person, users: users.filter(u => normalizeName(u.firstName) === name || normalizeName(u.nickname) === name) }
		})
		.filter(match => match.users.length > 0)

	// A set, because multiple Immich people can have the same name
	const warnings = new Set<string>()

	for (const match of matches) {
		const name = match.person.name.trim()
		const [user] = match.users

		if (match.users.length > 1) {
			warnings.add(`${name} niet gekoppeld: meerdere gebruikers met deze naam`)
			continue
		}

		// The stored person can be gone, for example after merging people in Immich
		if (user.immichPersonId && existingPersonIds.has(user.immichPersonId)) {
			warnings.add(`${name} niet gekoppeld: deze gebruiker is al aan een andere persoon in Immich gekoppeld`)
			continue
		}

		if (matches.some(m => m !== match && m.users.includes(user))) {
			warnings.add(`${name} niet gekoppeld: meerdere personen in Immich passen bij deze gebruiker`)
			continue
		}

		await db.user.update({
			where: { id: user.id },
			data: { immichPersonId: match.person.id },
		})

		userIdByPersonId.set(match.person.id, user.id)
		log(`Linked Immich person ${match.person.id} to user ${user.id}`)
	}

	return { userIdByPersonId, warnings: [...warnings] }
}

type FaceBox = { x1: number; y1: number; x2: number; y2: number }

/**
 * Get the position of every person in a photo, as fractions (0-1) of its width and height
 */
function getFaceBoxes(faces: AssetFaceResponseDto[]) {
	const boxes = new Map<string, FaceBox>()
	const area = (box: FaceBox) => (box.x2 - box.x1) * (box.y2 - box.y1)
	const fraction = (value: number, size: number) => Math.min(Math.max(value / size, 0), 1)

	for (const face of faces) {
		if (!face.person || !face.imageWidth || !face.imageHeight) continue

		const box = {
			x1: fraction(face.boundingBoxX1, face.imageWidth),
			y1: fraction(face.boundingBoxY1, face.imageHeight),
			x2: fraction(face.boundingBoxX2, face.imageWidth),
			y2: fraction(face.boundingBoxY2, face.imageHeight),
		}

		// Someone can be in a photo twice (mirrors, collages), keep the biggest face
		const current = boxes.get(face.person.id)
		if (!current || area(box) > area(current)) boxes.set(face.person.id, box)
	}

	return boxes
}

/**
 * Syncs the people Immich recognised back to IBS3. People without a user end up in ImmichUnknownPerson,
 * and move to ImmichPerson in the first sync after they are linked. Known people are also tagged in the
 * photo (PhotoPersonTag), tags made by hand are never changed.
 * @returns Warnings about people that could not be linked to a user, and photos that could not be synced
 */
export async function syncImmichPeopleWithIbs3(): Promise<string[]> {
	checkEnv()

	log('Starting people sync from immich')

	const albumId = settings.getOrSkError(Setting.IMMICH_ALBUM_ID)

	const { userIdByPersonId, warnings } = await linkImmichPeople()

	const assets = await getAssetsInAlbum(albumId, true)
	const peopleByAssetId = new Map(assets.map(a => [a.id, a.people]))

	const photos = await db.photo.findMany({
		where: {
			immichAssetId: { not: null },
		},
		select: { id: true, immichAssetId: true },
	})

	// Without people data we don't know who is in the photo, so keep what we have
	const syncable = photos.flatMap(photo => {
		const people = peopleByAssetId.get(photo.immichAssetId!)
		return people ? [{ id: photo.id, assetId: photo.immichAssetId!, people }] : []
	})

	if (syncable.length < photos.length) {
		log(`Skipping ${photos.length - syncable.length} photos, not in the album or no people data`)
	}

	let failed = 0
	let lastError = ''

	for (const batch of chunk(syncable, BATCH_SIZE)) {
		const known: ({ userId: number; photoId: number } & Partial<FaceBox>)[] = []
		const unknown: ({ immichPersonId: string; name: string | null; photoId: number } & Partial<FaceBox>)[] = []
		const syncedIds: number[] = []

		// Immich only gives the position of faces per photo, so get a few at the same time
		for (const group of chunk(batch, FACE_REQUESTS)) {
			await Promise.all(
				group.map(async photo => {
					let boxes = new Map<string, FaceBox>()

					if (photo.people.length > 0) {
						try {
							boxes = getFaceBoxes(await getFaces({ id: photo.assetId }))
						} catch (err) {
							// Keep what we have for this photo, next sync tries again
							log(`Could not get faces of photo ${photo.id}`, err)
							failed++
							lastError = String((isHttpError(err) && err.data?.message) || err)
							return
						}
					}

					syncedIds.push(photo.id)

					for (const person of photo.people) {
						const userId = userIdByPersonId.get(person.id)
						const box = boxes.get(person.id)

						if (userId !== undefined) {
							known.push({ userId, photoId: photo.id, ...box })
						} else {
							unknown.push({ immichPersonId: person.id, name: person.name.trim() || null, photoId: photo.id, ...box })
						}
					}
				}),
			)
		}

		// Replace everything, so corrections made in Immich are synced as well
		const photoId = { in: syncedIds }

		await db.$transaction([
			db.immichPerson.deleteMany({ where: { photoId } }),
			db.immichUnknownPerson.deleteMany({ where: { photoId } }),
			db.photoPersonTag.deleteMany({ where: { photoId, taggerId: IMMICH_TAGGER_ID } }),
			db.immichPerson.createMany({ data: known, skipDuplicates: true }),
			db.immichUnknownPerson.createMany({ data: unknown, skipDuplicates: true }),
			// Skips people that are already tagged by hand
			db.photoPersonTag.createMany({
				data: known.map(({ userId, photoId }) => ({ userId, photoId, taggerId: IMMICH_TAGGER_ID })),
				skipDuplicates: true,
			}),
		])
	}

	log(`Synced people of ${syncable.length - failed} photos`)

	if (failed > 0) {
		warnings.push(`${failed} foto's niet gesynchroniseerd, gezichten ophalen mislukt: ${lastError}`)
	}

	return warnings
}

const BATCH_SIZE = 500
const FACE_REQUESTS = 10

// User 0 is the tagger of every PhotoPersonTag made by the Immich sync
const IMMICH_TAGGER_ID = 0

function chunk<T>(items: T[], size: number) {
	const chunks: T[][] = []
	for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size))
	return chunks
}

export async function getAssetsInAlbum(albumId: string, withPeople = false) {
	checkEnv()

	// Immich doesn't remember these between pages, so send them with every request
	const search = {
		filter: {
			albumIds: {
				all: [albumId],
			},
		},
		withPeople,
	}

	const assets: AssetResponseDto[] = []

	let data = await searchAssets({ metadataSearchDto: search })

	while (data.assets.nextCursor) {
		assets.push(...data.assets.items)
		data = await searchAssets({
			metadataSearchDto: {
				...search,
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
