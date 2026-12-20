import { z } from 'zod'

import { formatJobTime, jobDateKey, jobDateOnly, zonedJobDateTime } from './time'

export type JobDurationMode = 'finite' | 'indefinite'

/** Form dates/clocks use the existing Zagreb date-key and HH:mm conventions. */
export type JobDurationFormInput = {
    startDate: string
    startClock: string
    endClock: string
    closeDate: string
} & ({ durationMode?: 'finite'; endDate: string } | { durationMode: 'indefinite'; endDate: null })

// New mode accepts a valid calendar key or an explicit-offset instant, never a timezone-less ISO datetime.
const indefiniteStartDate = z.union([z.iso.date(), z.iso.datetime({ offset: true })])

/** One representative daily shift, not a generator of future occurrences. */
export function indefiniteDailyJobTimes(startDate: string, startClock: string, endClock: string) {
    if (!indefiniteStartDate.safeParse(startDate).success) {
        throw new RangeError('Datum početka nije valjan.')
    }
    const date = jobDateOnly(startDate)
    const startKey = jobDateKey(date)
    const start = startClock.trim()
    const end = endClock.trim()
    // The existing converter validates each clock; HH:mm order determines overnight anchoring.
    const startTime = zonedJobDateTime(startKey, start)
    if (start === end) {
        throw new RangeError('Početak i kraj dnevnog radnog vremena moraju biti različiti.')
    }
    if (end < start) {
        date.setUTCDate(date.getUTCDate() + 1)
    }
    const endTime = zonedJobDateTime(jobDateKey(date), end)
    return { startTime, endTime }
}

const fields = {
    closeDate: z.string().min(1),
    endTime: z.string().min(1),
    startDate: z.string().min(1),
    startTime: z.string().min(1),
}

const finite = z.object({
    ...fields,
    durationMode: z.literal('finite').optional(),
    endDate: z.string().min(1),
})
const indefinite = z.object({
    ...fields,
    closeDate: z.iso.datetime({ offset: true }),
    durationMode: z.literal('indefinite'),
    endDate: z.null(),
    endTime: z.iso.datetime({ offset: true }),
    startDate: indefiniteStartDate,
    startTime: z.iso.datetime({ offset: true }),
})

/** Write-only duration fragment. Existing job/profile/read schemas stay unchanged. */
export const jobDurationWriteSchema = z.union([finite, indefinite]).superRefine((value, context) => {
    try {
        const startDate = jobDateOnly(value.startDate)
        const startTime = new Date(value.startTime)
        const endTime = new Date(value.endTime)
        if ([startTime, endTime, new Date(value.closeDate)].some((date) => Number.isNaN(date.getTime()))) {
            throw new RangeError('Datum ili vrijeme nisu valjani.')
        }
        if (value.durationMode === 'indefinite') {
            const canonical = indefiniteDailyJobTimes(value.startDate, formatJobTime(startTime), formatJobTime(endTime))
            if (startTime.getTime() !== canonical.startTime.getTime() || endTime.getTime() !== canonical.endTime.getTime()) {
                throw new RangeError('Dnevno radno vrijeme mora biti vezano uz datum početka i pripadajući sljedeći dan.')
            }
        } else {
            const endDate = jobDateOnly(value.endDate)
            if (
                endDate.getTime() < startDate.getTime() ||
                jobDateOnly(startTime).getTime() !== startDate.getTime() ||
                jobDateOnly(endTime).getTime() !== endDate.getTime() ||
                endTime.getTime() <= startTime.getTime()
            ) {
                throw new RangeError('Datum i vrijeme završetka nisu valjani.')
            }
        }
    } catch (error) {
        context.addIssue({ code: 'custom', message: error instanceof RangeError ? error.message : 'Datum nije valjan.' })
    }
})

export type JobDurationWrite = z.infer<typeof jobDurationWriteSchema>

/** Finite output intentionally omits durationMode and preserves the existing five fields. */
export function jobDurationPayload(input: JobDurationFormInput): JobDurationWrite {
    if (input.durationMode !== undefined && input.durationMode !== 'finite' && input.durationMode !== 'indefinite') {
        throw new RangeError('Način trajanja nije valjan.')
    }
    const closeDate = zonedJobDateTime(input.closeDate, '23:59').toISOString()
    if (input.durationMode === 'indefinite') {
        if (input.endDate !== null) {
            throw new RangeError('Neodređeno trajanje mora imati izričito null za datum završetka.')
        }
        const times = indefiniteDailyJobTimes(input.startDate, input.startClock, input.endClock)
        return jobDurationWriteSchema.parse({
            closeDate,
            durationMode: 'indefinite',
            endDate: null,
            endTime: times.endTime.toISOString(),
            startDate: jobDateKey(input.startDate),
            startTime: times.startTime.toISOString(),
        })
    }
    const payload = {
        startDate: jobDateKey(input.startDate),
        endDate: jobDateKey(input.endDate),
        startTime: zonedJobDateTime(input.startDate, input.startClock).toISOString(),
        endTime: zonedJobDateTime(input.endDate, input.endClock).toISOString(),
        closeDate,
    }
    jobDurationWriteSchema.parse(payload)
    return payload
}
