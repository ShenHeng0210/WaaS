export type Database = {
  public: {
    Tables: {
      companies: {
        Row: {
          id: string;
          name: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          created_by?: string | null;
          created_at?: string;
        };
      };
      memberships: {
        Row: {
          id: number;
          company_id: string;
          user_id: string;
          role: "owner" | "manager" | "member";
          created_at: string;
        };
        Insert: {
          id?: number;
          company_id: string;
          user_id: string;
          role?: "owner" | "manager" | "member";
          created_at?: string;
        };
        Update: {
          id?: number;
          company_id?: string;
          user_id?: string;
          role?: "owner" | "manager" | "member";
          created_at?: string;
        };
      };
      shifts: {
        Row: {
          id: string;
          company_id: string;
          worker_name: string;
          shift_date: string;
          shift_type: string;
          overtime_hours: number;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          worker_name: string;
          shift_date: string;
          shift_type: string;
          overtime_hours?: number;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          worker_name?: string;
          shift_date?: string;
          shift_type?: string;
          overtime_hours?: number;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
      };
      reports: {
        Row: {
          id: string;
          company_id: string;
          shift_id: string | null;
          area: string;
          severity: "low" | "medium" | "high";
          description: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          shift_id?: string | null;
          area: string;
          severity?: "low" | "medium" | "high";
          description: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          shift_id?: string | null;
          area?: string;
          severity?: "low" | "medium" | "high";
          description?: string;
          created_by?: string | null;
          created_at?: string;
        };
      };
      report_attachments: {
        Row: {
          id: string;
          report_id: string;
          file_path: string;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          report_id: string;
          file_path: string;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          report_id?: string;
          file_path?: string;
          uploaded_by?: string | null;
          created_at?: string;
        };
      };
    };
  };
};

