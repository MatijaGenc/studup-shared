import { z } from 'zod'
import { MAX_JOB_HOURLY_RATE } from './constants'
import { ComplaintStatus } from './enums'

const ONLY_NUMBERS_REGEX = /^\d+$/
// Mobile numbers use 90 to 99. The other codes are the area codes and services of the Croatian numbering plan.
const CROATIAN_PHONE_REGEX =
    /^(?:\+385|0)(?:1|9\d|20|21|22|23|31|32|33|34|35|40|42|43|44|47|48|49|51|52|53|54|55|56|62|63|64|65|71|72|73|74|75|76|77|81|82|83|84|85|86|87|88|89)\d{6,7}$/

/** Drops separators and invisible marks, and writes 00385, 385 and an extra zero after the country code as +385. */
function compactPhoneNumber(value: string): string {
    return value.replace(/[\s\p{Cf}\p{Pd}./()]/gu, '').replace(/^(?:\+|00)?3850?/, '+385')
}

export const messages = {
    required: 'Polje je obvezno.',
    invalidDate: 'Datum nije ispravnog formata.',
    invalidEmail: 'Email nije pravilnog formata.',
    emailMaxLength: 'Email mora sadržavati do 45 znakova.',
    jmbagLength: 'JMBAG mora sadržavati 10 brojeva.',
    jmbagOnlyNumbers: 'JMBAG mora sadržavati samo brojeve.',
    phoneMaxLength: 'Broj telefona mora sadržavati do 25 znakova.',
    passwordMinLength: 'Lozinka mora sadržavati najmanje 8 znakova.',
    passwordMaxLength: 'Lozinka mora sadržavati do 50 znakova.',
    passwordLowercase: 'Lozinka mora sadržavati barem jedno malo slovo.',
    passwordUppercase: 'Lozinka mora sadržavati barem jedno veliko slovo.',
    passwordNumber: 'Lozinka mora sadržavati barem jedan broj.',
    nameMaxLength: 'Ime mora sadržavati do 45 znakova.',
    surnameMaxLength: 'Prezime mora sadržavati do 45 znakova.',
    oibLength: 'OIB mora sadržavati 11 znakova.',
    oibOnlyNumbers: 'OIB mora sadržavati samo brojeve.',
    addressMaxLength: 'Adresa može sadržavati do 100 znakova.',
    companyNameMaxLength: 'Ime tvrtke mora sadržavati do 90 znakova.',
    invalidCode: 'Kod je neispravnog formata.',
    jobDescriptionMaxLength: 'Opis posla mora sadržavati do 500 znakova.',
    jobTitleMaxLength: 'Naslov posla može sadržavati do 70 znakova.',
    jobHourlyRateMax: 'Satnica može iznositi najviše 1000 EUR.',
    jobHourlyRatePrecision: 'Satnica može imati najviše dva decimalna mjesta.',
    invalidPhoneFormat: 'Broj telefona nije ispravnog formata.',
    gdprConsentRequired: 'Suglasnost za obradu osobnih podataka je obvezna.',
}

export const email = z.string().min(1, messages.required).max(45, messages.emailMaxLength).email(messages.invalidEmail)

export const jmbag = z
    .string()
    .min(1, messages.required)
    .length(10, messages.jmbagLength)
    .regex(ONLY_NUMBERS_REGEX, messages.jmbagOnlyNumbers)

export const phoneNumber = z
    .string()
    .min(1, messages.required)
    .max(25, messages.phoneMaxLength)
    .transform(compactPhoneNumber)
    .pipe(z.string().regex(CROATIAN_PHONE_REGEX, messages.invalidPhoneFormat))

export const password = z
    .string()
    .min(1, messages.required)
    .min(8, messages.passwordMinLength)
    .max(50, messages.passwordMaxLength)
    .regex(/[a-z]/, messages.passwordLowercase)
    .regex(/[A-Z]/, messages.passwordUppercase)
    .regex(/[0-9]/, messages.passwordNumber)

export const firstName = z.string().min(1, messages.required).max(45, messages.nameMaxLength)

export const lastName = z.string().min(1, messages.required).max(45, messages.surnameMaxLength)

export const oib = z
    .string()
    .min(1, { message: messages.required })
    .length(11, messages.oibLength)
    .regex(ONLY_NUMBERS_REGEX, messages.oibOnlyNumbers)

export const address = z.string().min(1, { message: messages.required }).max(100, messages.addressMaxLength)

export const companyName = z.string().min(1, { message: messages.required }).max(90, { message: messages.companyNameMaxLength })

export const verificationCode = z.string().length(6, { message: messages.invalidCode })

export const rating = z.number().int().min(1).max(5)

export const jobDescription = z.string().max(500, messages.jobDescriptionMaxLength)

const hasAtMostTwoDecimals = (value: number) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6

// Wages are stored as a Float for now; only amounts representable as whole cents are
// accepted so a future Decimal/cents migration cannot inherit silent rounding drift.
export const jobHourlyRate = z
    .number()
    .positive(messages.required)
    .max(MAX_JOB_HOURLY_RATE, messages.jobHourlyRateMax)
    .refine(hasAtMostTwoDecimals, messages.jobHourlyRatePrecision)

export const maximumApprovedApplications = z.number().int().min(1)

export const jobTitle = z.string().min(1, messages.required).max(70, messages.jobTitleMaxLength)

const containsUnsupportedDateCharacters = (value: string) => {
    for (const character of value) {
        const codePoint = character.codePointAt(0) ?? 0
        if (codePoint === 0 || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return true
    }
    return false
}

export const stringDate = z.union([
    z.null(),
    z.string().transform((dateString, context) => {
        if (dateString === '') return null
        if (containsUnsupportedDateCharacters(dateString)) {
            context.addIssue({ code: z.ZodIssueCode.custom, message: messages.invalidDate })
            return z.NEVER
        }
        const date = new Date(dateString)
        if (Number.isNaN(date.getTime())) {
            context.addIssue({ code: z.ZodIssueCode.custom, message: messages.invalidDate })
            return z.NEVER
        }
        return date
    }),
    z.date().refine((date) => !Number.isNaN(date.getTime()), { message: messages.invalidDate }),
])

export const gdprConsent = z.literal(true, { message: messages.gdprConsentRequired })

export const studentSchema = z.object({
    email,
    password,
    firstName,
    lastName,
    jmbag,
    phoneNumber,
    address,
    universityId: z.string(),
    gdprConsent,
})

export const employerSchema = z.object({
    email,
    password,
    companyName,
    oib,
    phoneNumber,
    address,
    gdprConsent,
})

export const jobSchema = z.object({
    title: jobTitle,
    description: jobDescription,
    hourlyRate: jobHourlyRate,
    phoneNumber,
    startDate: stringDate,
    endDate: stringDate,
    startTime: stringDate,
    endTime: stringDate,
    categoryId: z.string(),
    closeDate: stringDate,
    maximumApprovedApplications,
    jobType: z.enum(['NORMAL', 'FAST']),
})

export const complaintSchema = z.object({
    title: z.string().min(1, messages.required).max(100),
    description: z.string().min(1, messages.required).max(1000),
    categoryId: z.string(),
    status: z.nativeEnum(ComplaintStatus).optional(),
})

export const createJobComplaintSchema = z.object({
    description: z.string().min(1, messages.required).max(1000),
    jobId: z.string().uuid(),
})
