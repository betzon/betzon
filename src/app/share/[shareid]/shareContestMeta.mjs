import { isShareJoinable, isShareProcessed } from './shareSettlement.mjs'
import { formatMxPick, parseShareContestId, parseShareContestKey } from './loadShareContest.mjs'

export { parseShareContestId, parseShareContestKey }

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.betzon.com').replace(/\/$/, '')
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

const API_BASE = (process.env.BETZON_API_BASE || (
    process.env.NODE_ENV === 'development'
        ? 'http://localhost:2040/api/v1'
        : 'https://teams-server-xkro.onrender.com/api/v1'
)).replace(/\/$/, '')

export function shareContestUrl(contestId) {
    return `${SITE_URL}/share/${contestId}`
}

export function shareContestImageUrl(contestId) {
    return `${SITE_URL}/api/share-contest/${contestId}/og`
}

export function formatPropLabel(prop) {
    return String(prop ?? '')
        .split(' ')
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
}

function sideLabel(item) {
    return String(item?.athlete_name ?? item?.team_name ?? item?.name ?? '').trim()
}

export function shareSideNames(items) {
    const namedItems = (items ?? []).filter((item) => sideLabel(item))
    return namedItems.map((item) => {
        const name = sideLabel(item)
        if (namedItems.length < 2 || !item?.athlete_name) return name
        const parts = name.split(/\s+/)
        return parts.length > 1 ? `${parts[0]} ${Array.from(parts[parts.length - 1])[0]}.` : name
    })
}

export function buildShareTitle(contest) {
    if (!contest) return 'Betzon Contest'
    if (contest.sport === 'mx') {
        return contest.legs.map(leg => [leg.rider, leg.opponent_rider].filter(Boolean).join(' vs ')).join(' & ')
            || 'Betzon MX Contest'
    }
    const winners = shareSideNames(contest.winners).join(' & ')
    const losers = shareSideNames(contest.losers).join(' & ')
    const prop = formatPropLabel(contest.config?.prop ?? contest.prop)
    const matchup = [winners, losers].filter(Boolean).join(' vs ')
    if (matchup) return prop ? `${matchup} · ${prop}` : matchup
    if (contest.caption) return String(contest.caption)
    return 'Betzon Contest'
}

export function buildShareLinkTitle(contest) {
    if (contest?.sport === 'mx') return `${buildShareTitle(contest)} · ${contest.event_name}`
    if (isShareProcessed(contest)) return contest?.statuses?.result_status === 'refunded' ? 'Contest refunded · Betzon' : 'The results are in! See who won on Betzon.'
    if (contest && !isShareJoinable(contest)) return buildShareTitle(contest)
    const viewer = contest?.finances?.viewer ?? contest?.viewer
    const raw = String(viewer?.winnings_multiple ?? '').trim()
    const match = raw.match(/^(\d+(?:\.\d+)?)\s*[x×]?$/i)
    const multiple = match ? Number(match[1]) : 0
    return Number.isFinite(multiple) && multiple > 1
        ? `Win ${multiple}× your entry. Take the challenge!`
        : 'Back your pick. Take the challenge!'
}

export function buildShareDescription(contest) {
    if (contest?.sport === 'mx') {
        return contest.legs.map(leg => `${leg.rider} · ${formatMxPick(leg)}`).join('. ')
    }
    const explainer = contest?.config?.prop_explainer?.opponent
    if (explainer) return explainer
    const creator = contest?.creator?.username
    if (creator) return `Challenge @${creator}'s pick on Betzon.`
    return 'Open this contest on Betzon to win.'
}

export function pickContestImage(contest) {
    const candidates = [
        contest?.image,
        contest?.image_url,
        contest?.imageUrl,
        contest?.group?.url,
        contest?.group?.image_url,
        ...(contest?.winners ?? []).map((item) => item?.image || item?.image_url || item?.headshot),
        ...(contest?.losers ?? []).map((item) => item?.image || item?.image_url || item?.headshot),
    ]
    return candidates.find((url) => /^https:\/\//i.test(String(url ?? ''))) || null
}

export async function fetchShareContest(contestId, {
    fetchImpl = fetch,
    timeoutMs = 4000,
} = {}) {
    try {
        const { contest } = await requestShareContest(contestId, { fetchImpl, timeoutMs })
        return contest
    } catch {
        return null
    }
}

export async function requestShareContest(contestId, { fetchImpl = fetch, timeoutMs = 8000 } = {}) {
    const key = parseShareContestKey(contestId)
    if (!key) throw Object.assign(new Error('Invalid contest id'), { status: 400 })
    const isMx = key.startsWith('mx-')
    const id = isMx ? key.slice(3) : key
    const endpoint = isMx ? `mx/${id}` : id
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
        const response = await fetchImpl(`${API_BASE}/landing/share/${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                platform: 'web',
                'x-api-key': 'mb52ea2d-4567-4956-9d19-35a7e75a2c17',
            },
            cache: 'no-store',
            signal: controller.signal,
        })
        if (response.status === 400 || response.status === 404) {
            throw Object.assign(new Error('Contest not found'), { status: response.status })
        }
        if (!response.ok) throw new Error('Contest unavailable')
        const data = await response.json()
        if (parseShareContestId(data?.contest?.id) !== id ||
            (data.contest.sport === 'mx') !== isMx ||
            (isMx && (!Array.isArray(data.contest.legs) || !data.contest.legs.length))) throw new Error('Contest unavailable')
        return data
    } finally {
        clearTimeout(timer)
    }
}
