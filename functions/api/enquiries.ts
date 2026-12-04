import type { PagesContextLike } from '../_lib/types.ts';
import { getClientIp, jsonResponse, requireAdmin } from '../_lib/auth.ts';
import { checkRateLimit, recordRateLimitHit } from '../_lib/rateLimit.ts';
import { appendAuditLog, listAllKVKeys, requireKV } from '../_lib/storage.ts';

export type EnquiryStatus =
  | 'new'
  | 'contacted'
  | 'follow_up_required'
  | 'scheduled'
  | 'enrolled'
  | 'not_interested'
  | 'archived';

export interface EnquiryRecord {
  id: string;
  type: 'admission' | 'visit';
  studentName?: string;
  age?: string;
  grade?: string;
  academicYear?: string;
  parentName: string;
  phone: string;
  preferredDate?: string;
  timeSlot?: string;
  message?: string;
  status: EnquiryStatus;
  notes?: string;
  followUpDate?: string;
  createdAt: string;
  updatedAt: string;
}

function cleanStr(val: unknown, maxLen = 200): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function csvEscape(val: string): string {
  const raw = val || '';
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

const ENQUIRY_RATE_LIMIT = { maxAttempts: 5, windowSeconds: 10 * 60 }; // 5 submissions / 10 minutes
const URL_IN_TEXT_RE = /(?:https?:\/\/|www\.)/i;

export async function onRequestPost(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON payload.' }, 400);
  }

  // Honeypot trap for automated bots
  for (const trapField of ['website', 'honeypot', 'company']) {
    if (typeof body[trapField] === 'string' && body[trapField].trim().length > 0) {
      return jsonResponse(
        { success: false, code: 'INVALID_SUBMISSION', error: 'Invalid enquiry submission.' },
        400
      );
    }
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(env, 'enquiry', ip, ENQUIRY_RATE_LIMIT);
  if (!rate.allowed) {
    return jsonResponse(
      {
        success: false,
        code: 'RATE_LIMITED',
        error: `Too many enquiry submissions from your network. Please wait ${rate.retryAfterSec}s or contact the school via WhatsApp.`,
      },
      429,
      { 'Retry-After': String(rate.retryAfterSec || ENQUIRY_RATE_LIMIT.windowSeconds) }
    );
  }

  if (body.type !== undefined && body.type !== 'admission' && body.type !== 'visit') {
    return jsonResponse({ success: false, error: 'Invalid enquiry type.' }, 400);
  }

  const type = body.type === 'visit' ? 'visit' : 'admission';
  const parentName = cleanStr(body.parentName, 100);
  const studentName = type === 'admission' ? cleanStr(body.studentName, 100) : undefined;
  const phone = cleanStr(body.phone, 30);
  const digits = phone.replace(/\D/g, '');

  if (parentName.length < 2 || URL_IN_TEXT_RE.test(parentName)) {
    return jsonResponse(
      { success: false, error: 'Please enter a valid parent/guardian name.' },
      400
    );
  }

  if (type === 'admission' && (!studentName || studentName.length < 2 || URL_IN_TEXT_RE.test(studentName))) {
    return jsonResponse(
      { success: false, error: 'Please enter a valid student name.' },
      400
    );
  }

  if (digits.length < 10 || digits.length > 15 || /^(\d)\1{9,}$/.test(digits)) {
    return jsonResponse(
      { success: false, error: 'Parent name and valid 10-digit phone are required.' },
      400
    );
  }

  await recordRateLimitHit(env, 'enquiry', ip, ENQUIRY_RATE_LIMIT);

  const now = new Date().toISOString();
  const id = `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: EnquiryRecord = {
    id,
    type,
    studentName,
    age: type === 'admission' ? cleanStr(body.age, 40) : undefined,
    grade: type === 'admission' ? cleanStr(body.grade, 40) : undefined,
    academicYear: type === 'admission' ? cleanStr(body.academicYear, 25) : undefined,
    parentName,
    phone,
    preferredDate: type === 'visit' ? cleanStr(body.preferredDate, 40) : undefined,
    timeSlot: type === 'visit' ? cleanStr(body.timeSlot, 40) : undefined,
    message: cleanStr(body.message, 500) || undefined,
    status: 'new',
    createdAt: now,
    updatedAt: now,
  };

  const key = `enquiries:${type}:${id}`;
  await kv.put(key, JSON.stringify(record), {
    metadata: { type, status: 'new', createdAt: now },
  });

  return jsonResponse({ success: true, id: record.id }, 201);
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  const url = new URL(request.url);
  const typeFilter = url.searchParams.get('type');
  const format = url.searchParams.get('format');
  const searchQuery = (url.searchParams.get('search') || '').trim().toLowerCase();
  const statusFilter = (url.searchParams.get('status') || '').trim();
  const dateFrom = (url.searchParams.get('dateFrom') || '').trim();
  const dateTo = (url.searchParams.get('dateTo') || '').trim();
  const sortOrder = url.searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const pageSize = Math.min(250, Math.max(1, Number(url.searchParams.get('pageSize') || 250)));

  const prefix =
    typeFilter === 'admission' || typeFilter === 'visit'
      ? `enquiries:${typeFilter}:`
      : 'enquiries:';

  const keys = await listAllKVKeys(kv, prefix, 500);
  const fetched = await Promise.all(
    keys.map(async (k) => {
      try {
        return (await kv.get(k.name, 'json')) as EnquiryRecord | null;
      } catch {
        return null;
      }
    })
  );
  let records: EnquiryRecord[] = fetched.filter((r): r is EnquiryRecord => Boolean(r));

  if (statusFilter && statusFilter !== 'all') {
    records = records.filter((r) => r.status === statusFilter);
  }
  if (dateFrom) {
    records = records.filter((r) => (r.createdAt || '').slice(0, 10) >= dateFrom);
  }
  if (dateTo) {
    records = records.filter((r) => (r.createdAt || '').slice(0, 10) <= dateTo);
  }
  if (searchQuery) {
    records = records.filter((r) =>
      [r.parentName, r.studentName, r.phone, r.grade, r.message, r.notes]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(searchQuery))
    );
  }

  records.sort((a, b) =>
    sortOrder === 'oldest'
      ? (a.createdAt || '').localeCompare(b.createdAt || '')
      : (b.createdAt || '').localeCompare(a.createdAt || '')
  );

  const total = records.length;
  const pagedRecords = format === 'csv' ? records : records.slice((page - 1) * pageSize, page * pageSize);

  if (format === 'csv') {
    const header = [
      'ID',
      'Type',
      'Status',
      'Parent Name',
      'Phone',
      'Student Name',
      'Age',
      'Grade',
      'Academic Year',
      'Preferred Date',
      'Time Slot',
      'Message',
      'Staff Notes',
      'Created At',
    ].join(',');
    const rows = records.map((r) =>
      [
        csvEscape(r.id),
        csvEscape(r.type),
        csvEscape(r.status),
        csvEscape(r.parentName),
        csvEscape(r.phone),
        csvEscape(r.studentName || ''),
        csvEscape(r.age || ''),
        csvEscape(r.grade || ''),
        csvEscape(r.academicYear || ''),
        csvEscape(r.preferredDate || ''),
        csvEscape(r.timeSlot || ''),
        csvEscape(r.message || ''),
        csvEscape(r.notes || ''),
        csvEscape(r.createdAt),
      ].join(',')
    );
    return new Response([header, ...rows].join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="olive-tree-${typeFilter || 'all'}-enquiries.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  return jsonResponse({ success: true, total, page, pageSize, records: pagedRecords });
}

export async function onRequestPatch(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  let body: {
    id?: string;
    ids?: string[];
    type?: 'admission' | 'visit';
    status?: EnquiryRecord['status'];
    notes?: string;
    followUpDate?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON payload.' }, 400);
  }

  const targetIds = Array.isArray(body.ids) && body.ids.length > 0 ? body.ids : body.id ? [body.id] : [];
  if (targetIds.length === 0 || (body.type !== 'admission' && body.type !== 'visit')) {
    return jsonResponse({ success: false, error: 'Enquiry id(s) and type are required.' }, 400);
  }

  const validStatuses = new Set<EnquiryStatus>([
    'new',
    'contacted',
    'follow_up_required',
    'scheduled',
    'enrolled',
    'not_interested',
    'archived',
  ]);
  const updatedRecords: EnquiryRecord[] = [];

  for (const targetId of targetIds) {
    const key = `enquiries:${body.type}:${targetId}`;
    const existing = (await kv.get(key, 'json')) as EnquiryRecord | null;
    if (!existing) continue;
    const updated: EnquiryRecord = {
      ...existing,
      status: body.status && validStatuses.has(body.status) ? body.status : existing.status,
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : existing.notes,
      followUpDate:
        typeof body.followUpDate === 'string'
          ? body.followUpDate.slice(0, 25) || undefined
          : existing.followUpDate,
      updatedAt: new Date().toISOString(),
    };
    await kv.put(key, JSON.stringify(updated), {
      metadata: { type: body.type, status: updated.status, createdAt: updated.createdAt },
    });
    updatedRecords.push(updated);
  }

  if (updatedRecords.length === 0) {
    return jsonResponse({ success: false, error: 'Enquiry record(s) not found.' }, 404);
  }

  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: updatedRecords.length > 1 ? 'BULK_UPDATE_ENQUIRIES' : 'UPDATE_ENQUIRY',
    target: `${body.type}:${updatedRecords.length}`,
    details: `Status -> ${updatedRecords[0].status}`,
  });

  return jsonResponse({
    success: true,
    record: updatedRecords[0],
    updatedCount: updatedRecords.length,
  });
}

export async function onRequestDelete(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  const url = new URL(request.url);
  let id = (url.searchParams.get('id') || '').trim();
  let type = (url.searchParams.get('type') || '').trim();

  if (!id || !type) {
    try {
      const body = (await request.json()) as { id?: string; type?: string };
      if (!id && typeof body.id === 'string') id = body.id.trim();
      if (!type && typeof body.type === 'string') type = body.type.trim();
    } catch {
      // No JSON body
    }
  }

  if (
    !id ||
    id.includes('..') ||
    id.includes('/') ||
    id.includes('\\') ||
    (type !== 'admission' && type !== 'visit')
  ) {
    return jsonResponse({ success: false, error: 'Valid enquiry id and type are required.' }, 400);
  }

  const key = `enquiries:${type}:${id}`;
  const existing = (await kv.get(key, 'json')) as EnquiryRecord | null;
  if (!existing) {
    return jsonResponse({ success: false, error: 'Enquiry record not found.' }, 404);
  }

  await kv.delete(key);
  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: 'DELETE_ENQUIRY',
    target: `${type}:${id}`,
    details: existing.studentName
      ? `${existing.studentName} (${existing.parentName})`
      : existing.parentName,
  });

  return jsonResponse({ success: true, deleted: id, type });
}
