// Supabase Types - Auto-generated types for database tables
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          email: string
          avatar_url: string | null
          specialty: string
          clinic_name: string | null
          phone: string | null
          onboarding_completed: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          email: string
          avatar_url?: string | null
          specialty: string
          clinic_name?: string | null
          phone?: string | null
          onboarding_completed?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          email?: string
          avatar_url?: string | null
          specialty?: string
          clinic_name?: string | null
          phone?: string | null
          onboarding_completed?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      recordings: {
        Row: {
          id: string
          user_id: string
          name: string
          audio_url: string
          audio_file_path: string
          duration_seconds: number | null
          file_size_bytes: number | null
          transcription_url: string | null
          transcription_text: string | null
          status: 'saved' | 'processing' | 'completed' | 'failed'
          error_message: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          audio_url: string
          audio_file_path: string
          duration_seconds?: number | null
          file_size_bytes?: number | null
          transcription_url?: string | null
          transcription_text?: string | null
          status?: 'saved' | 'processing' | 'completed' | 'failed'
          error_message?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          audio_url?: string
          audio_file_path?: string
          duration_seconds?: number | null
          file_size_bytes?: number | null
          transcription_url?: string | null
          transcription_text?: string | null
          status?: 'saved' | 'processing' | 'completed' | 'failed'
          error_message?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
