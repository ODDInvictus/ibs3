import type { PageServerLoad } from './$types'
import db from '$lib/server/db'

export const load = (async ({ params }) => {
	const person = await db.user.findUnique({
		where: {
			ldapId: params.ldapId,
		},
		select: {
			id: true,
			firstName: true,
			lastName: true,
		},
	})

	if (!person) return {}

	const photos = await db.photo.findMany({
		where: {
			visible: true,
			peopleTagged: {
				some: {
					userId: person.id,
				},
			},
		},
		orderBy: {
			createdAt: 'desc',
		},
		select: {
			id: true,
			description: true,
			file: {
				select: {
					filename: true,
				},
			},
		},
	})

	return {
		person,
		photos,
	}
}) satisfies PageServerLoad
