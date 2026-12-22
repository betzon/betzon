export function parseShareContestId(value) {
    const raw = String(value ?? '').trim()
    return /^[1-9]\d*$/.test(raw) && Number(raw) <= 2147483647 ? raw : null
}

export function parseShareContestKey(value) {
    const raw = String(value ?? '').trim()
    const id = parseShareContestId(raw.startsWith('mx-') ? raw.slice(3) : raw)
    if (!id) return null
    return raw.startsWith('mx-') ? `mx-${id}` : id
}

export function formatMxPick(leg) {
    if (leg.opponent_rider) return `Beats ${leg.opponent_rider} by more than ${leg.line} positions`
    const label = leg.market === 'fastest_qualifier' || /^fq$/i.test(leg.prop_name?.trim()) ? 'Fastest Qualifier'
        : leg.market === 'holeshot' || /^hole\s*shot$/i.test(leg.prop_name?.trim()) ? 'Holeshot'
            : leg.market === 'podium' ? 'Podium' : leg.prop_name
    return [label, leg.side, leg.line].filter(value => value != null).join(' ')
}

export async function loadShareContest(contestId, {
    fetchImpl = fetch,
    controller = new AbortController(),
    timeoutMs = 12000,
} = {}) {
    let timer
    const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(new Error('Contest request timed out'))
            controller.abort()
        }, timeoutMs)
    })

    try {
        return await Promise.race([
            (async () => {
                const response = await fetchImpl(`/api/share-contest/${contestId}`, {
                    signal: controller.signal,
                    cache: 'no-store',
                })
                // Include reading the body in the deadline as well.
                const data = await response.json()
                if (!response.ok || !data?.contest) {
                    const error = new Error('Contest unavailable')
                    error.status = response.status
                    throw error
                }
                return data
            })(),
            deadline,
        ])
    } finally {
        clearTimeout(timer)
    }
}
