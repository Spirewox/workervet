/**
 * Candidate profile facts (spec 4). Values mirror the backend enums in
 * worker-vet-be/src/user/dto/create-user.dto.ts; keep them in sync.
 */
import axios, { isAxiosError } from 'axios';

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River',
  'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano',
  'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo',
  'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

export const EDUCATION_OPTIONS = [
  { value: 'ssce', label: 'SSCE / O-Level' },
  { value: 'ond', label: 'OND' },
  { value: 'nce', label: 'NCE' },
  { value: 'hnd', label: 'HND' },
  { value: 'bachelors', label: "Bachelor's degree" },
  { value: 'masters', label: "Master's degree" },
  { value: 'doctorate', label: 'Doctorate' },
  { value: 'other', label: 'Other' },
] as const;

export const AVAILABILITY_OPTIONS = [
  { value: 'immediate', label: 'Immediately' },
  { value: 'two_weeks', label: 'Within 2 weeks' },
  { value: 'one_month_plus', label: 'In a month or more' },
] as const;

export type Education = (typeof EDUCATION_OPTIONS)[number]['value'];
export type Availability = (typeof AVAILABILITY_OPTIONS)[number]['value'];

export interface CandidateProfile {
  _id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  location?: string | null;
  years_experience?: number | null;
  highest_education?: Education | null;
  availability?: Availability | null;
  expected_salary?: number | null;
  linkedin_url?: string | null;
  target_department?: string | { _id: string; department_name?: string } | null;
  cv?: { filename: string; url: string } | null;
}

/** Same rule as the backend: Nigerian +234XXXXXXXXXX / 0XXXXXXXXXX, or another international +number. */
export const normalisePhone = (value: string) => value.replace(/[\s\-().]/g, '');
export const isValidPhone = (value: string) => /^(\+234\d{10}|0\d{10}|\+[1-9]\d{7,14})$/.test(normalisePhone(value));
export const PHONE_HINT = 'e.g. 0803 123 4567 or +234 803 123 4567';

export const isValidLinkedIn = (value: string) => /^https?:\/\/([a-z0-9-]+\.)*linkedin\.com\//i.test(value.trim());

/** Stored as "City, State" so recruiters can filter on either part. */
export const formatLocation = (city: string, state: string) =>
  [city.trim(), state.trim()].filter(Boolean).join(', ');

export const parseLocation = (location?: string | null): { city: string; state: string } => {
  if (!location) return { city: '', state: '' };
  const i = location.lastIndexOf(',');
  const tail = (i >= 0 ? location.slice(i + 1) : location).trim();
  const state = NIGERIAN_STATES.find(s => s.toLowerCase() === tail.toLowerCase()) ?? '';
  if (!state) return { city: location.trim(), state: '' };
  return { city: i >= 0 ? location.slice(0, i).trim() : '', state };
};

/** Optional facts that make a profile "complete" for recruiters. */
export const PROFILE_CHECKS: { key: keyof CandidateProfile; label: string }[] = [
  { key: 'phone', label: 'phone number' },
  { key: 'location', label: 'location' },
  { key: 'years_experience', label: 'years of experience' },
  { key: 'highest_education', label: 'highest education' },
  { key: 'availability', label: 'availability' },
];

export const missingProfileFields = (profile?: Partial<CandidateProfile> | null) =>
  PROFILE_CHECKS.filter(({ key }) => {
    const v = profile?.[key];
    return v === undefined || v === null || v === '';
  }).map(c => c.label);

// ---- CV upload: only the types POST /uploads/cv accepts ----
export const CV_ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const CV_MAX_BYTES = 10 * 1024 * 1024;
const CV_MIME = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

/** Returns an error message, or null when the file can be uploaded. */
export const cvFileError = (file: File): string | null => {
  const ext = file.name.toLowerCase().split('.').pop();
  const okType = CV_MIME.includes(file.type) || ext === 'pdf' || ext === 'docx';
  if (ext === 'doc') return 'Old Word files (.doc) are not supported. Save your CV as PDF or .docx and try again.';
  if (!okType || (ext !== 'pdf' && ext !== 'docx')) return 'Your CV must be a PDF or a Word (.docx) file.';
  if (file.size > CV_MAX_BYTES) return 'Your CV must be 10 MB or smaller.';
  return null;
};

// ---- API ----
const base_url = import.meta.env.VITE_BASE_URL;

/** PATCH /users/candidate/:id (owner-only). Surfaces the server's validation message. */
export const updateProfile = async (id: string, data: Partial<CandidateProfile>) => {
  try {
    const res = await axios.patch(`${base_url}users/candidate/${id}`, data, { withCredentials: true });
    return res.data as CandidateProfile;
  } catch (error) {
    if (isAxiosError(error)) {
      const msg = error.response?.data?.message;
      throw new Error(Array.isArray(msg) ? msg[0] : msg || error.message);
    }
    throw error;
  }
};

