import { Avatar, Box, Stack, Typography } from '@mui/material'
import { formatMxPick } from './loadShareContest.mjs'
import { formatContestTime, getClosingLabel, formatRiderResult } from './shareSettlement.mjs'

const muted = { color: '#989BAA', fontSize: 13, lineHeight: 1.35 }

function RiderRow({ name, affiliation, photo, className, result, pick }) {
    const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
    return (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{
            border: '1px solid #32343B', borderRadius: '16px', bgcolor: '#131418', px: 1.75, py: 1.5,
        }}>
            <Avatar src={photo || undefined} alt="" sx={{ width: 48, height: 48, bgcolor: '#1F222C', color: '#fff', fontSize: 16, flexShrink: 0 }}>
                {initials}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                {affiliation && <Typography sx={muted}>{affiliation}</Typography>}
                <Typography sx={{ color: '#fff', fontSize: 17, fontWeight: 700 }}>{name}</Typography>
                {className && <Typography sx={muted}>{className}</Typography>}
                {result && <Typography sx={{ color: '#FF9539', fontSize: 14, fontWeight: 700 }}>{result}</Typography>}
            </Box>
            {pick && <Typography sx={{ flexShrink: 0, maxWidth: '40%', color: '#fff', fontSize: 14, fontWeight: 700, textAlign: 'right' }}>
                {pick}
            </Typography>}
        </Stack>
    )
}

export default function MxShareSlip({ contest }) {
    const matchup = contest.legs.length === 1 && contest.legs[0].opponent_rider ? contest.legs[0] : null
    const starts = formatContestTime(contest.event_starts_at)
    const closing = getClosingLabel(contest)
    return (
        <Stack spacing={matchup ? 1.25 : 0.75}>
            <Stack direction="row" spacing={1.5} alignItems="flex-end" justifyContent="space-between" sx={{ mb: 0.5 }}>
                <Box>
                    <Typography component="h1" sx={{ color: '#fff', fontWeight: 750, fontSize: 24, lineHeight: 1.15 }}>
                        {contest.event_name}
                    </Typography>
                    {starts && <Typography component="time" dateTime={contest.event_starts_at} sx={muted}>{starts}</Typography>}
                </Box>
                {closing && <Box sx={{ textAlign: 'right' }}>
                    <Typography sx={{ ...muted, fontWeight: 700 }}>{closing.label}</Typography>
                    <Typography component="time" dateTime={contest.close_time} sx={muted}>{closing.time}</Typography>
                </Box>}
            </Stack>

            {contest.legs.map((leg, index) => (
                <RiderRow key={index} name={leg.rider} affiliation={leg.affiliation_label} className={leg.class_name}
                    photo={leg.photo_url} result={formatRiderResult(leg.result, leg.market)} pick={matchup ? null : formatMxPick(leg)} />
            ))}

            {matchup && <>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 0.5 }}>
                    <Box sx={{ flex: 1, height: '1px', bgcolor: '#32343B' }} />
                    <Typography sx={{ color: '#FF9539', bgcolor: '#341C0A', border: '1px solid #FF9539',
                        borderRadius: '999px', px: 1.5, py: 0.5, fontSize: 14, fontWeight: 700 }}>
                        {matchup.line == null ? 'Positions' : `${Number(matchup.line) >= 0 ? '+' : ''}${matchup.line} Positions`}
                    </Typography>
                    <Box sx={{ flex: 1, height: '1px', bgcolor: '#32343B' }} />
                </Stack>
                <RiderRow name={matchup.opponent_rider} affiliation={matchup.opponent_affiliation_label} className={matchup.class_name}
                    photo={matchup.opponent_photo_url} result={formatRiderResult(matchup.opponent_result, matchup.market)} />
            </>}
        </Stack>
    )
}
