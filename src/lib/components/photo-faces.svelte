<script lang="ts">
	type Box<T = number | null> = { x1: T; y1: T; x2: T; y2: T }

	type Props = {
		src: string
		alt: string
		people?: (Box & { userId: number; user: { firstName: string } })[]
		unknownPeople?: (Box & { immichPersonId: string; name: string | null })[]
		onclick?: () => void
	}

	let { src, alt, people = [], unknownPeople = [], onclick }: Props = $props()

	const faces = $derived(
		[
			...people.map(p => ({ ...p, id: p.userId, name: p.user.firstName })),
			...unknownPeople.map(p => ({ ...p, id: p.immichPersonId, name: p.name ?? 'Onbekend' })),
		]
			.filter((f): f is typeof f & Box<number> => f.x1 !== null)
			.sort((a, b) => b.x2 - b.x1 - (a.x2 - a.x1)),
	)

	function showNameOnTouch(event: MouseEvent) {
		if ((event as PointerEvent).pointerType === 'touch') event.stopPropagation()
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="photo-faces" {onclick}>
	<img {src} {alt} />

	{#each faces as { id, name, x1, y1, x2, y2 } (id)}
		<button
			type="button"
			class={['face', { above: y2 > 0.85, left: x1 + x2 < 0.5, right: x1 + x2 > 1.5 }]}
			style:left="{x1 * 100}%"
			style:top="{y1 * 100}%"
			style:width="{(x2 - x1) * 100}%"
			style:height="{(y2 - y1) * 100}%"
			onclick={showNameOnTouch}>
			<span>{name}</span>
		</button>
	{/each}
</div>

<style lang="scss">
	.photo-faces {
		position: relative;
		display: inline-block;
		max-width: 100%;

		&:hover .face {
			border-color: rgb(255 255 255 / 40%);
		}
	}

	img {
		display: block;
		max-width: 100%;
		max-height: var(--photo-max-height, none);
	}

	.face {
		all: unset;
		position: absolute;
		box-sizing: border-box;
		border: 2px solid transparent;
		border-radius: 4px;

		span {
			position: absolute;
			top: calc(100% + 6px);
			left: 50%;
			transform: translateX(-50%);
			padding: 2px 8px;
			border-radius: 4px;
			background-color: rgb(0 0 0 / 75%);
			color: white;
			font-size: 0.875rem;
			white-space: nowrap;
			pointer-events: none;
			opacity: 0;
		}

		&.above span {
			top: auto;
			bottom: calc(100% + 6px);
		}

		&.left span {
			left: 0;
			transform: none;
		}

		&.right span {
			left: auto;
			right: 0;
			transform: none;
		}
	}

	.photo-faces .face:is(:hover, :focus) {
		z-index: 1;
		border-color: white;

		span {
			opacity: 1;
		}
	}
</style>
