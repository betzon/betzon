import { NextResponse } from 'next/server'
import { requestShareContest } from '../../../share/[shareid]/shareContestMeta.mjs'

export async function GET(_request, { params }) {
    try {
        const data = await requestShareContest(params?.shareid)
        return NextResponse.json(data)
    } catch (error) {
        const status = error.status === 400 || error.status === 404 ? error.status : 502
        const message = status === 502 ? 'Contest unavailable' : error.message
        return NextResponse.json({ status: false, message }, { status })
    }
}
