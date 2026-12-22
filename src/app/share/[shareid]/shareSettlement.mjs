// Match the mobile app's participant outcome pills using actual settlement data.
export function isShareProcessed(contest) {
    return ['settled', 'refunded', 'creator_won', 'opponent_won'].includes(contest?.statuses?.result_status ?? contest?.result_status)
        || [4, 5, 6, 7, 8, 9].includes(Number(contest?.contestResultStatusId))
}

export function formatContestTime(value) {
    const timestamp = Date.parse(value)
    if (!Number.isFinite(timestamp)) return null
    return new Intl.DateTimeFormat('en-US', {
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    }).format(timestamp)
}

export function getClosingLabel(contest) {
    const time = formatContestTime(contest?.close_time)
    if (!time) return null
    const closed = isShareProcessed(contest) || (contest.statuses?.gate_status && contest.statuses.gate_status !== 'open')
        || Date.parse(contest.close_time) <= Date.now()
    return { time, label: closed ? 'Closed' : 'Closes' }
}

export function formatRiderResult(result, market) {
    if (!result) return null
    if (market === 'holeshot' && result.holeshot != null) return result.holeshot ? 'Won Holeshot' : 'No Holeshot'
    if (market === 'fastest_qualifier' && result.fastest_qualifier != null) {
        return result.fastest_qualifier ? 'Fastest Qualifier' : 'Not Fastest Qualifier'
    }
    if (result.status === 'finished' && Number.isInteger(result.position) && result.position > 0) {
        const ordinal = new Intl.PluralRules('en', { type: 'ordinal' }).select(result.position)
        return `${result.position}${{ one: 'st', two: 'nd', few: 'rd', other: 'th' }[ordinal]} position`
    }
    return { dns: 'DNS', dnf: 'DNF', dnq: 'DNQ', dsq: 'DSQ', withdrawn: 'Withdrawn' }[result.status] ?? null
}

export function formatSoccerStat(athlete, prop, processed = false) {
    const rawCount = athlete?.stat_count
    if (!processed && (athlete?.dnp || rawCount == null || rawCount === '')) return null
    const count = Number(rawCount ?? 0)
    if (!Number.isFinite(count)) return null
    const name = (athlete?.stat_name || prop || '').replace(/^[+-]?\d+(?:\.\d+)?\s*/, '').trim()
        .replace(/^successful\s+(tackles?)$/i, '$1')
    if (!name) return String(count)

    const words = name.split(/\s+/)
    const last = words[words.length - 1]
    const nounIndex = words.length > 1 && (/^(won|made|scored|blocked|conceded|attempted|completed|saved|drawn)$/i.test(last)
        || words[1].toLowerCase() === 'on') ? 0 : words.length - 1
    const word = words[nounIndex]
    const base = word.replace(/s$/i, '') || word
    words[nounIndex] = count === 1 ? base : `${base}s`
    return `${count} ${words.join(' ')}`
}

export function isShareJoinable(contest) {
    if (!contest || isShareProcessed(contest)) return false
    if (contest.statuses?.gate_status && contest.statuses.gate_status !== 'open') return false
    if (contest.statuses?.result_status && contest.statuses.result_status !== 'not_started') return false
    const closeTime = Date.parse(contest.close_time)
    return !Number.isFinite(closeTime) || closeTime > Date.now()
}

export function shareParticipantResult(contest, participant, role) {
    const entry = role === 'creator'
        ? contest?.outcomes?.creator
        : contest?.outcomes?.opponents?.[participant?.id]
    if (!['won', 'lost', 'refund'].includes(entry?.outcome)) return null
    if (entry.outcome === 'refund') return { outcome: 'refund', label: 'Refunded' }
    if (entry.outcome === 'won' && entry.amount == null) return { outcome: 'won', label: 'Won' }
    const value = Number(entry.amount ?? 0)
    if (!Number.isFinite(value) || value < 0) return null
    const amount = `$${Number.isInteger(value) ? value : value.toFixed(2)}`
    return { outcome: entry.outcome, label: amount }
}
