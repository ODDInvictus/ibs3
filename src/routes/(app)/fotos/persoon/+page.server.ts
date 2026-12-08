import db from '$lib/server/db'
import type { PageServerLoad } from './$types'

export const load = (async () => {
	const users = await db.user.findMany({
		where: {
			NOT: {
				id: 0,
			},
			PhotoTaggedIn: {
				some: {
					photo: {
						visible: true,
					},
				},
			},
		},
		orderBy: {
			firstName: 'asc',
		},
		select: {
			firstName: true,
			profilePicture: true,
			ldapId: true,
		},
	})

	return { users }
}) satisfies PageServerLoad
