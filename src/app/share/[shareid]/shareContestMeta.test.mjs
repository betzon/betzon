import test from 'node:test'
import assert from 'node:assert/strict'
import {
    parseShareContestId,
    buildShareTitle,
    buildShareLinkTitle,
    buildShareDescription,
    pickContestImage,
    shareContestUrl,
    shareContestImageUrl,
    fetchShareContest,
    requestShareContest,
} from './shareContestMeta.mjs'

const contest191 = {
    id: 191,
    caption: null,
    prop: '+0.5 goals',
    config: {
        prop: '+0.5 goals',
        prop_explainer: {
            opponent: 'You win if Will Hughes does not score +0.5 goals more than Jake Bidwell.',
        },
    },
    winners: [{ athlete_name: 'Will Hughes' }],
    losers: [{ athlete_name: 'Jake Bidwell' }],
    creator: { username: 'zackovando' },
}

test('parses contest ids', () => {
    assert.equal(parseShareContestId('191'), '191')
    assert.equal(parseShareContestId('0'), null)
    assert.equal(parseShareContestId('abc'), null)
})

test('builds contest 191 title and description', () => {
    assert.equal(buildShareTitle(contest191), 'Will Hughes vs Jake Bidwell · +0.5 Goals')
    assert.match(buildShareDescription(contest191), /Will Hughes/)
})

test('falls back when contest data is missing', () => {
    assert.equal(buildShareTitle(null), 'Betzon Contest')
    assert.equal(buildShareDescription(null), 'Open this contest on Betzon to win.')
    assert.equal(pickContestImage(contest191), null)
})

test('picks a public contest image when present', () => {
    const url = 'https://cdn.example.com/contest.png'
    assert.equal(pickContestImage({ image_url: url }), url)
    assert.equal(pickContestImage({ winners: [{ image: 'http://insecure.example/a.png' }] }), null)
})

test('builds public share and og image urls', () => {
    assert.equal(shareContestUrl('191'), 'https://www.betzon.com/share/191')
    assert.equal(shareContestImageUrl('191'), 'https://www.betzon.com/api/share-contest/191/og')
})

test('fetchShareContest returns the contest body', async () => {
    const contest = await fetchShareContest('191', {
        fetchImpl: async (url) => {
            assert.match(url, /\/landing\/share\/191$/)
            return { ok: true, json: async () => ({ contest: contest191 }) }
        },
    })
    assert.equal(contest.id, 191)
})

test('shares the requested soccer team matchup using the same data as the preview', async () => {
    const teamContest = {
        id: 192,
        config: { type: 'team_vs_team', prop: 'winner' },
        statuses: { gate_status: 'locked', result_status: 'not_started' },
        winners: [{ team_name: 'Chelsea (CHE)' }],
        losers: [{ team_name: 'Brighton (BHA)' }],
    }
    const fetchImpl = async () => ({ ok: true, json: async () => ({ contest: teamContest }) })
    assert.equal((await requestShareContest('192', { fetchImpl })).contest, teamContest)
    assert.equal(buildShareLinkTitle(await fetchShareContest('192', { fetchImpl })), 'Chelsea (CHE) vs Brighton (BHA) · Winner')
    await assert.rejects(requestShareContest('191', { fetchImpl }), /Contest unavailable/)
    assert.equal(await fetchShareContest('191', { fetchImpl }), null)
})

test('distinguishes invalid, missing and temporarily unavailable contests', async () => {
    await assert.rejects(requestShareContest('2147483648'), { status: 400 })
    await assert.rejects(requestShareContest('192', { fetchImpl: async () => ({ status: 404 }) }), { status: 404 })
    await assert.rejects(requestShareContest('192', { fetchImpl: async () => ({ status: 503 }) }), /Contest unavailable/)
})

test('uses the MX endpoint, sport and exact ID for a rider contest', async () => {
    const riderContest = {
        id: 191,
        sport: 'mx',
        event_name: 'Anaheim 1',
        legs: [{ rider: 'Eli Tomac', opponent_rider: 'Cooper Webb', line: 1.5 }],
    }
    const fetchImpl = async (url) => {
        assert.match(url, /\/landing\/share\/mx\/191$/)
        return { ok: true, json: async () => ({ contest: riderContest }) }
    }
    const contest = await fetchShareContest('mx-191', { fetchImpl })
    assert.equal(buildShareLinkTitle(contest), 'Eli Tomac vs Cooper Webb · Anaheim 1')
    assert.equal(buildShareDescription(contest), 'Eli Tomac · Beats Cooper Webb by more than 1.5 positions')
    assert.equal(shareContestUrl('mx-191'), 'https://www.betzon.com/share/mx-191')
    assert.equal(shareContestImageUrl('mx-191'), 'https://www.betzon.com/api/share-contest/mx-191/og')
    const soccerResponse = async () => ({ ok: true, json: async () => ({ contest: contest191 }) })
    await assert.rejects(requestShareContest('mx-191', { fetchImpl: soccerResponse }), /Contest unavailable/)
})

test('abbreviates each multi-athlete side independently', () => {
    const pair = [{ athlete_name: 'John Doe' }, { athlete_name: 'Jane Doe' }]
    const single = [{ athlete_name: 'Full Name' }]
    assert.equal(buildShareTitle({ winners: pair, losers: single }), 'John D. & Jane D. vs Full Name')
    assert.equal(buildShareTitle({ winners: single, losers: pair }), 'Full Name vs John D. & Jane D.')
    assert.equal(buildShareTitle({ winners: pair, losers: pair }), 'John D. & Jane D. vs John D. & Jane D.')
})

test('preserves team names and single-word athlete names', () => {
    assert.equal(buildShareTitle({ winners: [{ team_name: 'New York Knicks' }, { team_name: 'Boston Celtics' }], losers: [{ athlete_name: 'Pelé' }] }), 'New York Knicks & Boston Celtics vs Pelé')
    assert.equal(buildShareTitle({ winners: [{ athlete_name: 'Pelé' }, { athlete_name: 'Jane Doe' }], losers: [{ athlete_name: 'Full Name' }] }), 'Pelé & Jane D. vs Full Name')
})

test('link title uses the actual payout without changing the image matchup title', () => {
    const contest = { ...contest191, finances: { viewer: { winnings_multiple: '2x' } } }
    assert.equal(buildShareLinkTitle(contest), 'Win 2× your entry. Take the challenge!')
    assert.equal(buildShareLinkTitle({ viewer: { winnings_multiple: '3.5x' } }), 'Win 3.5× your entry. Take the challenge!')
    assert.equal(buildShareLinkTitle(null), 'Back your pick. Take the challenge!')
    assert.equal(buildShareLinkTitle({ viewer: { winnings_multiple: 'invalid' } }), 'Back your pick. Take the challenge!')
    assert.equal(buildShareTitle(contest), 'Will Hughes vs Jake Bidwell · +0.5 Goals')
})
