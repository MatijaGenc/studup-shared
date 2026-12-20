import { z } from 'zod';
export type JobDurationMode = 'finite' | 'indefinite';
/** Form dates/clocks use the existing Zagreb date-key and HH:mm conventions. */
export type JobDurationFormInput = {
    startDate: string;
    startClock: string;
    endClock: string;
    closeDate: string;
} & ({
    durationMode?: 'finite';
    endDate: string;
} | {
    durationMode: 'indefinite';
    endDate: null;
});
/** One representative daily shift, not a generator of future occurrences. */
export declare function indefiniteDailyJobTimes(startDate: string, startClock: string, endClock: string): {
    startTime: Date;
    endTime: Date;
};
/** Write-only duration fragment. Existing job/profile/read schemas stay unchanged. */
export declare const jobDurationWriteSchema: z.ZodUnion<readonly [z.ZodObject<{
    closeDate: z.ZodString;
    endTime: z.ZodString;
    startDate: z.ZodString;
    startTime: z.ZodString;
    durationMode: z.ZodOptional<z.ZodLiteral<"finite">>;
    endDate: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    closeDate: z.ZodISODateTime;
    durationMode: z.ZodLiteral<"indefinite">;
    endDate: z.ZodNull;
    endTime: z.ZodISODateTime;
    startDate: z.ZodUnion<readonly [z.ZodISODate, z.ZodISODateTime]>;
    startTime: z.ZodISODateTime;
}, z.core.$strip>]>;
export type JobDurationWrite = z.infer<typeof jobDurationWriteSchema>;
/** Finite output intentionally omits durationMode and preserves the existing five fields. */
export declare function jobDurationPayload(input: JobDurationFormInput): JobDurationWrite;
//# sourceMappingURL=job-duration.d.ts.map