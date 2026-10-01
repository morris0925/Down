import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
);

export interface Session {
  id: string;
  title: string;
  description: string | null;
  date_from: string;
  date_to: string;
  duration_hours: number;
  target_week: string;
  created_by: string;
  status: 'open' | 'closed' | 'decided';
  decided_time: string | null;
  created_at: string;
}

export interface Participant {
  id: string;
  session_id: string;
  name: string;
  submitted_at: string | null;
}

export interface Availability {
  id: string;
  participant_id: string;
  session_id: string;
  time_slots: string; // JSON stringified TimeSlot[]
  raw_constraints: string | null;
  ai_summary: string | null;
  created_at: string;
}

export const db = {
  // Sessions
  async getSession(id: string): Promise<Session | null> {
    const { data } = await supabase.from('sessions').select('*').eq('id', id).single();
    return data ?? null;
  },
  async createSession(session: Session): Promise<void> {
    const { error } = await supabase.from('sessions').insert(session);
    if (error) throw new Error(`建立 session 失敗：${error.message}`);
  },
  async updateSession(id: string, patch: Partial<Session>): Promise<void> {
    const { error } = await supabase.from('sessions').update(patch).eq('id', id);
    if (error) throw new Error(`更新 session 失敗：${error.message}`);
  },

  // Participants
  async getParticipant(id: string): Promise<Participant | null> {
    const { data } = await supabase.from('participants').select('*').eq('id', id).single();
    return data ?? null;
  },
  async getParticipantsBySession(sessionId: string): Promise<Participant[]> {
    const { data } = await supabase.from('participants').select('*').eq('session_id', sessionId);
    return data ?? [];
  },
  async createParticipant(participant: Participant): Promise<void> {
    const { error } = await supabase.from('participants').insert(participant);
    if (error) throw new Error(`建立參與者失敗：${error.message}`);
  },
  async updateParticipant(id: string, patch: Partial<Participant>): Promise<void> {
    const { error } = await supabase.from('participants').update(patch).eq('id', id);
    if (error) throw new Error(`更新參與者失敗：${error.message}`);
  },
  async countParticipantsBySession(sessionId: string): Promise<number> {
    const { count, error } = await supabase
      .from('participants')
      .select('*', { count: 'exact', head: true })
      .eq('session_id', sessionId);
    if (error) throw new Error(`查詢參與者失敗：${error.message}`);
    return count ?? 0;
  },

  // Availabilities
  async getAvailabilitiesBySession(sessionId: string): Promise<Availability[]> {
    const { data } = await supabase.from('availabilities').select('*').eq('session_id', sessionId);
    return data ?? [];
  },
  async upsertAvailability(avail: Availability): Promise<void> {
    // Try to find existing by participant_id + session_id
    const { data: existing } = await supabase
      .from('availabilities')
      .select('id')
      .eq('participant_id', avail.participant_id)
      .eq('session_id', avail.session_id)
      .single();

    if (existing) {
      const { error } = await supabase
        .from('availabilities')
        .update({ ...avail, id: existing.id })
        .eq('id', existing.id);
      if (error) throw new Error(`更新可用時間失敗：${error.message}`);
    } else {
      const { error } = await supabase.from('availabilities').insert(avail);
      if (error) throw new Error(`儲存可用時間失敗：${error.message}`);
    }
  },
};
