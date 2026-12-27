
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "body_weights": {
                  Row: {
                    "created_at": string,"id": string,"measured_at": string,"updated_at": string,"user_id": string,"weight_kg": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"measured_at": string,"updated_at"?: string,"user_id": string,"weight_kg": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"measured_at"?: string,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "body_weights_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"exercises": {
                  Row: {
                    "archived_at": string | null,"body_region": string,"created_at": string,"equipment": string,"id": string,"kind": string,"muscle": string | null,"name": string,"owner_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"body_region": string,"created_at"?: string,"equipment": string,"id"?: string,"kind"?: string,"muscle"?: string | null,"name": string,"owner_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"body_region"?: string,"created_at"?: string,"equipment"?: string,"id"?: string,"kind"?: string,"muscle"?: string | null,"name"?: string,"owner_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exercises_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_assignments": {
                  Row: {
                    "client_id": string,"created_at": string,"id": string,"message": string | null,"plan_id": string,"responded_at": string | null,"sent_at": string,"status": string,"trainer_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"id"?: string,"message"?: string | null,"plan_id": string,"responded_at"?: string | null,"sent_at"?: string,"status"?: string,"trainer_id": string,"updated_at"?: string
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"id"?: string,"message"?: string | null,"plan_id"?: string,"responded_at"?: string | null,"sent_at"?: string,"status"?: string,"trainer_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_assignments_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_assignments_plan_id_trainer_id_fkey"
      columns: ["plan_id","trainer_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id","owner_id"]
    }
                  ]
                },"plan_exercises": {
                  Row: {
                    "created_at": string,"exercise_id": string,"id": string,"notes": string | null,"owner_id": string,"plan_id": string,"position": number,"rest_seconds": number | null,"target_reps_max": number | null,"target_reps_min": number | null,"target_sets": number | null,"target_weight_kg": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exercise_id": string,"id"?: string,"notes"?: string | null,"owner_id": string,"plan_id": string,"position": number,"rest_seconds"?: number | null,"target_reps_max"?: number | null,"target_reps_min"?: number | null,"target_sets"?: number | null,"target_weight_kg"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"exercise_id"?: string,"id"?: string,"notes"?: string | null,"owner_id"?: string,"plan_id"?: string,"position"?: number,"rest_seconds"?: number | null,"target_reps_max"?: number | null,"target_reps_min"?: number | null,"target_sets"?: number | null,"target_weight_kg"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_exercises_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_exercises_plan_id_owner_id_fkey"
      columns: ["plan_id","owner_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id","owner_id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"notes": string | null,"owner_id": string,"source_assignment_id": string | null,"updated_at": string,"weekdays": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"notes"?: string | null,"owner_id": string,"source_assignment_id"?: string | null,"updated_at"?: string,"weekdays"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"owner_id"?: string,"source_assignment_id"?: string | null,"updated_at"?: string,"weekdays"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "plans_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plans_source_assignment_id_fkey"
      columns: ["source_assignment_id"]
isOneToOne: false
      referencedRelation: "plan_assignments"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"goal_start_kg": number | null,"goal_weight_kg": number | null,"id": string,"is_trainer": boolean,"unit_pref": string,"updated_at": string,"volume_unit": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"goal_start_kg"?: number | null,"goal_weight_kg"?: number | null,"id": string,"is_trainer"?: boolean,"unit_pref"?: string,"updated_at"?: string,"volume_unit"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"goal_start_kg"?: number | null,"goal_weight_kg"?: number | null,"id"?: string,"is_trainer"?: boolean,"unit_pref"?: string,"updated_at"?: string,"volume_unit"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"trainer_clients": {
                  Row: {
                    "accepted_at": string | null,"client_id": string | null,"created_at": string,"ended_at": string | null,"id": string,"invite_code": string | null,"status": string,"trainer_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"client_id"?: string | null,"created_at"?: string,"ended_at"?: string | null,"id"?: string,"invite_code"?: string | null,"status"?: string,"trainer_id": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"client_id"?: string | null,"created_at"?: string,"ended_at"?: string | null,"id"?: string,"invite_code"?: string | null,"status"?: string,"trainer_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trainer_clients_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trainer_clients_trainer_id_fkey"
      columns: ["trainer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"water_entries": {
                  Row: {
                    "amount_ml": number,"created_at": string,"drunk_at": string,"id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_ml": number,"created_at"?: string,"drunk_at": string,"id"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "amount_ml"?: number,"created_at"?: string,"drunk_at"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "water_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"water_goals": {
                  Row: {
                    "created_at": string,"effective_on": string,"goal_ml": number | null,"id": string,"set_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"effective_on": string,"goal_ml"?: number | null,"id"?: string,"set_at"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"effective_on"?: string,"goal_ml"?: number | null,"id"?: string,"set_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "water_goals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"workout_sets": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"distance_m": number | null,"duration_seconds": number | null,"exercise_id": string,"id": string,"is_warmup": boolean,"position": number,"reps": number | null,"rpe": number | null,"updated_at": string,"user_id": string,"weight_kg": number | null,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"distance_m"?: number | null,"duration_seconds"?: number | null,"exercise_id": string,"id"?: string,"is_warmup"?: boolean,"position": number,"reps"?: number | null,"rpe"?: number | null,"updated_at"?: string,"user_id": string,"weight_kg"?: number | null,"workout_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"distance_m"?: number | null,"duration_seconds"?: number | null,"exercise_id"?: string,"id"?: string,"is_warmup"?: boolean,"position"?: number,"reps"?: number | null,"rpe"?: number | null,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number | null,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_sets_workout_id_user_id_fkey"
      columns: ["workout_id","user_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "created_at": string,"ended_at": string | null,"id": string,"name": string,"notes": string | null,"origin": string,"plan_id": string | null,"started_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ended_at"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"origin"?: string,"plan_id"?: string | null,"started_at": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"ended_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"origin"?: string,"plan_id"?: string | null,"started_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workouts_plan_id_user_id_fkey"
      columns: ["plan_id","user_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "workouts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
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
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
