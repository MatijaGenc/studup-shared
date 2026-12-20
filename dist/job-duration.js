"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobDurationWriteSchema = void 0;
exports.indefiniteDailyJobTimes = indefiniteDailyJobTimes;
exports.jobDurationPayload = jobDurationPayload;
const zod_1 = require("zod");
const time_1 = require("./time");
// New mode accepts a valid calendar key or an explicit-offset instant, never a timezone-less ISO datetime.
const indefiniteStartDate = zod_1.z.union([zod_1.z.iso.date(), zod_1.z.iso.datetime({ offset: true })]);
/** One representative daily shift, not a generator of future occurrences. */
function indefiniteDailyJobTimes(startDate, startClock, endClock) {
    if (!indefiniteStartDate.safeParse(startDate).success) {
        throw new RangeError('Datum početka nije valjan.');
    }
    const date = (0, time_1.jobDateOnly)(startDate);
    const startKey = (0, time_1.jobDateKey)(date);
    const start = startClock.trim();
    const end = endClock.trim();
    // The existing converter validates each clock; HH:mm order determines overnight anchoring.
    const startTime = (0, time_1.zonedJobDateTime)(startKey, start);
    if (start === end) {
        throw new RangeError('Početak i kraj dnevnog radnog vremena moraju biti različiti.');
    }
    if (end < start) {
        date.setUTCDate(date.getUTCDate() + 1);
    }
    const endTime = (0, time_1.zonedJobDateTime)((0, time_1.jobDateKey)(date), end);
    return { startTime, endTime };
}
const fields = {
    closeDate: zod_1.z.string().min(1),
    endTime: zod_1.z.string().min(1),
    startDate: zod_1.z.string().min(1),
    startTime: zod_1.z.string().min(1),
};
const finite = zod_1.z.object({
    ...fields,
    durationMode: zod_1.z.literal('finite').optional(),
    endDate: zod_1.z.string().min(1),
});
const indefinite = zod_1.z.object({
    ...fields,
    closeDate: zod_1.z.iso.datetime({ offset: true }),
    durationMode: zod_1.z.literal('indefinite'),
    endDate: zod_1.z.null(),
    endTime: zod_1.z.iso.datetime({ offset: true }),
    startDate: indefiniteStartDate,
    startTime: zod_1.z.iso.datetime({ offset: true }),
});
/** Write-only duration fragment. Existing job/profile/read schemas stay unchanged. */
exports.jobDurationWriteSchema = zod_1.z.union([finite, indefinite]).superRefine((value, context) => {
    try {
        const startDate = (0, time_1.jobDateOnly)(value.startDate);
        const startTime = new Date(value.startTime);
        const endTime = new Date(value.endTime);
        if ([startTime, endTime, new Date(value.closeDate)].some((date) => Number.isNaN(date.getTime()))) {
            throw new RangeError('Datum ili vrijeme nisu valjani.');
        }
        if (value.durationMode === 'indefinite') {
            const canonical = indefiniteDailyJobTimes(value.startDate, (0, time_1.formatJobTime)(startTime), (0, time_1.formatJobTime)(endTime));
            if (startTime.getTime() !== canonical.startTime.getTime() || endTime.getTime() !== canonical.endTime.getTime()) {
                throw new RangeError('Dnevno radno vrijeme mora biti vezano uz datum početka i pripadajući sljedeći dan.');
            }
        }
        else {
            const endDate = (0, time_1.jobDateOnly)(value.endDate);
            if (endDate.getTime() < startDate.getTime() ||
                (0, time_1.jobDateOnly)(startTime).getTime() !== startDate.getTime() ||
                (0, time_1.jobDateOnly)(endTime).getTime() !== endDate.getTime() ||
                endTime.getTime() <= startTime.getTime()) {
                throw new RangeError('Datum i vrijeme završetka nisu valjani.');
            }
        }
    }
    catch (error) {
        context.addIssue({ code: 'custom', message: error instanceof RangeError ? error.message : 'Datum nije valjan.' });
    }
});
/** Finite output intentionally omits durationMode and preserves the existing five fields. */
function jobDurationPayload(input) {
    if (input.durationMode !== undefined && input.durationMode !== 'finite' && input.durationMode !== 'indefinite') {
        throw new RangeError('Način trajanja nije valjan.');
    }
    const closeDate = (0, time_1.zonedJobDateTime)(input.closeDate, '23:59').toISOString();
    if (input.durationMode === 'indefinite') {
        if (input.endDate !== null) {
            throw new RangeError('Neodređeno trajanje mora imati izričito null za datum završetka.');
        }
        const times = indefiniteDailyJobTimes(input.startDate, input.startClock, input.endClock);
        return exports.jobDurationWriteSchema.parse({
            closeDate,
            durationMode: 'indefinite',
            endDate: null,
            endTime: times.endTime.toISOString(),
            startDate: (0, time_1.jobDateKey)(input.startDate),
            startTime: times.startTime.toISOString(),
        });
    }
    const payload = {
        startDate: (0, time_1.jobDateKey)(input.startDate),
        endDate: (0, time_1.jobDateKey)(input.endDate),
        startTime: (0, time_1.zonedJobDateTime)(input.startDate, input.startClock).toISOString(),
        endTime: (0, time_1.zonedJobDateTime)(input.endDate, input.endClock).toISOString(),
        closeDate,
    };
    exports.jobDurationWriteSchema.parse(payload);
    return payload;
}
//# sourceMappingURL=job-duration.js.map