import 'server-only';
import { createServerSupabase } from '@/lib/supabase/server';
import type { AttRecord, AttSession } from './attendance';

export async function classSessions(classId: string): Promise<AttSession[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('attendance_sessions').select('id,class_id,title,starts_at,late_after,open').eq('class_id', classId).order('starts_at');
  return (data ?? []) as AttSession[];
}
export async function getSession(id: string): Promise<AttSession | null> {
  const db = await createServerSupabase();
  const { data } = await db.from('attendance_sessions').select('id,class_id,title,starts_at,late_after,open').eq('id', id).maybeSingle();
  return (data as AttSession | null) ?? null;
}
export async function classRecords(classId: string): Promise<AttRecord[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('attendance_records').select('session_id,student_id,status,method,note,recorded_at').eq('class_id', classId);
  return (data ?? []) as AttRecord[];
}
