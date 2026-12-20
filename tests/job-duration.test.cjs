const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { test } = require('node:test')
const shared = require('../dist/index.js')

const form = {
    startDate: '2027-01-15',
    endDate: null,
    startClock: '22:00',
    endClock: '06:00',
    closeDate: '2027-01-14',
    durationMode: 'indefinite',
}

test('indefinite daily clocks anchor overnight to the next Zagreb calendar day', () => {
    const payload = shared.jobDurationPayload(form)
    assert.deepEqual(payload, {
        closeDate: '2027-01-14T22:59:00.000Z',
        durationMode: 'indefinite',
        endDate: null,
        endTime: '2027-01-16T05:00:00.000Z',
        startDate: '2027-01-15',
        startTime: '2027-01-15T21:00:00.000Z',
    })
    const day = shared.jobDurationPayload({ ...form, startClock: '08:00', endClock: '16:00' })
    assert.equal(day.startTime, '2027-01-15T07:00:00.000Z')
    assert.equal(day.endTime, '2027-01-15T15:00:00.000Z')
})

test('finite form output preserves legacy JSON field order, values and omitted mode', () => {
    for (const [startDate, endDate, startClock, endClock] of [
        ['2027-01-15', '2027-01-15', '08:00', '16:00'],
        ['2027-07-15', '2027-07-17', '08:00', '08:00'],
        ['2027-03-27', '2027-03-29', '22:00', '06:00'],
    ]) {
        const legacy = {
            startDate: shared.jobDateKey(startDate),
            endDate: shared.jobDateKey(endDate),
            startTime: shared.zonedJobDateTime(startDate, startClock).toISOString(),
            endTime: shared.zonedJobDateTime(endDate, endClock).toISOString(),
            closeDate: shared.zonedJobDateTime(form.closeDate, '23:59').toISOString(),
        }
        for (const durationMode of [undefined, 'finite']) {
            const payload = shared.jobDurationPayload({ ...form, durationMode, startDate, endDate, startClock, endClock })
            assert.equal(JSON.stringify(payload), JSON.stringify(legacy))
            assert.equal(Object.hasOwn(payload, 'durationMode'), false)
        }
    }
})

test('equal daily clocks are invalid without changing valid multiday finite clocks', () => {
    assert.throws(() => shared.jobDurationPayload({ ...form, startClock: '08:00', endClock: '08:00' }), /različiti/)
    const finite = shared.jobDurationPayload({
        ...form,
        durationMode: 'finite',
        endDate: '2027-01-16',
        startClock: '08:00',
        endClock: '08:00',
    })
    assert.equal(shared.jobDurationWriteSchema.safeParse(finite).success, true)
})

test('overnight shifts preserve calendar rollover and real DST offset changes', () => {
    for (const [date, expectedEnd, hours] of [
        ['2027-03-27', '2027-03-28T04:00:00.000Z', 7],
        ['2027-10-30', '2027-10-31T05:00:00.000Z', 9],
        ['2027-12-31', '2028-01-01T05:00:00.000Z', 8],
        ['2028-02-28', '2028-02-29T05:00:00.000Z', 8],
        ['2028-02-29', '2028-03-01T05:00:00.000Z', 8],
    ]) {
        const result = shared.indefiniteDailyJobTimes(date, '22:00', '06:00')
        assert.equal(result.endTime.toISOString(), expectedEnd)
        assert.equal((result.endTime - result.startTime) / 3600000, hours)
    }
    const midnight = shared.indefiniteDailyJobTimes('2027-12-31', '23:59', '00:00')
    assert.equal(midnight.startTime.toISOString(), '2027-12-31T22:59:00.000Z')
    assert.equal(midnight.endTime.toISOString(), '2027-12-31T23:00:00.000Z')
})

test('spring gaps reject either anchor and autumn overlaps retain the earlier instant', () => {
    assert.throws(() => shared.indefiniteDailyJobTimes('2027-03-28', '02:30', '08:00'), /ne postoji/)
    assert.throws(() => shared.indefiniteDailyJobTimes('2027-03-27', '22:00', '02:30'), /ne postoji/)
    const result = shared.indefiniteDailyJobTimes('2027-10-31', '02:15', '02:45')
    assert.equal(result.startTime.toISOString(), '2027-10-31T00:15:00.000Z')
    assert.equal(result.endTime.toISOString(), '2027-10-31T00:45:00.000Z')
})

test('indefinite DTO rejects wrong date anchors, later overlap instants and timezone-less clocks', () => {
    const payload = shared.jobDurationPayload(form)
    for (const patch of [
        { startTime: '2027-01-14T21:00:00.000Z' },
        { endTime: '2030-01-16T05:00:00.000Z' },
        { endTime: '2027-01-15T05:00:00.000Z' },
        { startTime: '2027-01-15T22:00:00' },
        { closeDate: '2027-01-14T23:59:00' },
        { startTime: '2027-01-15T21:00:01.000Z' },
        { startTime: '2027-01-15T21:00:00.001Z' },
        { endTime: '2027-01-16T05:00:01.000Z' },
        { endTime: '2027-01-16T05:00:00.001Z' },
    ]) {
        assert.equal(shared.jobDurationWriteSchema.safeParse({ ...payload, ...patch }).success, false)
    }
    const overlap = shared.jobDurationPayload({ ...form, startDate: '2027-10-31', startClock: '02:15', endClock: '02:45' })
    assert.equal(shared.jobDurationWriteSchema.safeParse({ ...overlap, startTime: '2027-10-31T01:15:00.000Z' }).success, false)
    assert.equal(shared.jobDurationWriteSchema.safeParse({ ...payload, startTime: '2027-01-15T22:00:00+01:00' }).success, true)
})

test('mode, explicit null, required start and deadline cannot be inferred from missing data', () => {
    const payload = shared.jobDurationPayload(form)
    for (const patch of [
        { durationMode: undefined },
        { durationMode: 'unknown' },
        { durationMode: 'finite' },
        { endDate: undefined },
        { endDate: '' },
        { endDate: '2028-01-01' },
        { startDate: undefined },
        { startDate: null },
        { startDate: '' },
        { startDate: '2027-02-30' },
        { startDate: '2027-02-30T00:00:00.000Z' },
        { startDate: '2027-01-15T00:00:00' },
        { closeDate: undefined },
        { closeDate: null },
        { closeDate: '' },
        { closeDate: 'not-a-date' },
        { closeDate: '2027-02-30T22:59:00.000Z' },
        { closeDate: '2027-01-14T24:30:00.000Z' },
    ]) {
        assert.equal(shared.jobDurationWriteSchema.safeParse({ ...payload, ...patch }).success, false)
    }
    assert.throws(() => shared.jobDurationPayload({ ...form, durationMode: 'unknown' }), /Način/)
    assert.throws(() => shared.jobDurationPayload({ ...form, endDate: '2028-01-01' }), /null/)
    for (const durationMode of ['finite', 'indefinite']) {
        assert.throws(() =>
            shared.jobDurationPayload({
                ...form,
                durationMode,
                endDate: durationMode === 'finite' ? '2027-01-16' : null,
                closeDate: '2027-02-30',
            }),
        )
    }
})

test('builders leave caller-owned form values unchanged', () => {
    const indefinite = Object.freeze({ ...form })
    const finite = Object.freeze({ ...form, durationMode: 'finite', endDate: '2027-01-16' })
    const before = JSON.stringify([indefinite, finite])
    shared.jobDurationPayload(indefinite)
    shared.jobDurationPayload(finite)
    shared.indefiniteDailyJobTimes(indefinite.startDate, indefinite.startClock, indefinite.endClock)
    assert.equal(JSON.stringify([indefinite, finite]), before)
})

test('new daily mode validates explicit-offset start instants before Zagreb date normalization', () => {
    const explicit = shared.jobDurationPayload({ ...form, startDate: '2027-01-14T23:00:00.000Z' })
    assert.equal(explicit.startDate, '2027-01-15')
    assert.equal(explicit.startTime, '2027-01-15T21:00:00.000Z')
    for (const startDate of ['2027-02-30T00:00:00.000Z', '2027-01-15T00:00:00']) {
        assert.throws(() => shared.indefiniteDailyJobTimes(startDate, '22:00', '06:00'), /Datum početka/)
    }
})

test('malformed dates and clocks are rejected without normalizing them into indefinite jobs', () => {
    for (const [date, start, end] of [
        ['2027-02-30', '08:00', '16:00'],
        ['2027-01-15', '24:00', '06:00'],
        ['2027-01-15', '08:00', '24:00'],
        ['2027-01-15', '08:60', '16:00'],
        ['2027-01-15', '8:00', '16:00'],
        ['2027-01-15', '08:00', 'bad'],
    ]) {
        assert.throws(() => shared.indefiniteDailyJobTimes(date, start, end))
    }
})

test('daily and finite wire results do not depend on the process timezone', () => {
    const program = `const s=require('./dist');console.log(JSON.stringify([
        s.jobDurationPayload(${JSON.stringify(form)}),
        s.jobDurationPayload({...${JSON.stringify(form)},durationMode:'finite',endDate:'2027-01-18'})
    ]))`
    const outputs = ['UTC', 'Europe/Zagreb', 'America/New_York', 'Asia/Tokyo'].map((TZ) =>
        execFileSync(process.execPath, ['-e', program], {
            cwd: require('node:path').resolve(__dirname, '..'),
            env: { ...process.env, TZ },
            encoding: 'utf8',
        }),
    )
    assert.equal(new Set(outputs).size, 1)
})
