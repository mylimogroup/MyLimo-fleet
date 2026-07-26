/**
 * Supabase database schema types for MyLimo Fleet (Phase 4 foundation).
 * Keep in sync with supabase/migrations/*_phase4_foundation.sql
 *
 * Regenerate later with:
 *   npx supabase gen types typescript --project-id <id> > lib/supabase/database.types.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type IsoTimestamptz = string;
type IsoDate = string;

export interface Database {
  public: {
    Tables: {
      vehicles: {
        Row: {
          id: string;
          license_plate: string;
          brand: string;
          model: string;
          version: string;
          year: number;
          first_registration_date: IsoDate | null;
          vin: string;
          current_mileage: number;
          last_mileage_update_date: IsoDate | null;
          notes: string;
          purchase_date: IsoDate | null;
          purchase_price: number | null;
          /** Phase 3 manual operational status — never auto-derived. */
          operational_status: string;
          created_at: IsoTimestamptz;
          updated_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          license_plate: string;
          brand: string;
          model: string;
          version?: string;
          year: number;
          first_registration_date?: IsoDate | null;
          vin?: string;
          current_mileage?: number;
          last_mileage_update_date?: IsoDate | null;
          notes?: string;
          purchase_date?: IsoDate | null;
          purchase_price?: number | null;
          operational_status?: string;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          license_plate?: string;
          brand?: string;
          model?: string;
          version?: string;
          year?: number;
          first_registration_date?: IsoDate | null;
          vin?: string;
          current_mileage?: number;
          last_mileage_update_date?: IsoDate | null;
          notes?: string;
          purchase_date?: IsoDate | null;
          purchase_price?: number | null;
          operational_status?: string;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Relationships: [];
      };
      vehicle_documents: {
        Row: {
          id: string;
          vehicle_id: string;
          category: string;
          document_number: string;
          issue_date: IsoDate | null;
          expiration_date: IsoDate | null;
          issuer: string;
          cost: number | null;
          notes: string;
          pdf_url: string | null;
          pdf_name: string | null;
          file_storage_key: string | null;
          created_at: IsoTimestamptz;
          updated_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          category: string;
          document_number?: string;
          issue_date?: IsoDate | null;
          expiration_date?: IsoDate | null;
          issuer?: string;
          cost?: number | null;
          notes?: string;
          pdf_url?: string | null;
          pdf_name?: string | null;
          file_storage_key?: string | null;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          category?: string;
          document_number?: string;
          issue_date?: IsoDate | null;
          expiration_date?: IsoDate | null;
          issuer?: string;
          cost?: number | null;
          notes?: string;
          pdf_url?: string | null;
          pdf_name?: string | null;
          file_storage_key?: string | null;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "vehicle_documents_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      vehicle_costs: {
        Row: {
          id: string;
          vehicle_id: string;
          date: IsoDate;
          category: string;
          description: string;
          supplier: string;
          net_amount: number | null;
          vat_amount: number | null;
          vat_rate: number | null;
          total_amount: number;
          mileage: number | null;
          notes: string;
          invoice_pdf_url: string | null;
          invoice_pdf_name: string | null;
          created_at: IsoTimestamptz;
          updated_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          date: IsoDate;
          category: string;
          description?: string;
          supplier?: string;
          net_amount?: number | null;
          vat_amount?: number | null;
          vat_rate?: number | null;
          total_amount: number;
          mileage?: number | null;
          notes?: string;
          invoice_pdf_url?: string | null;
          invoice_pdf_name?: string | null;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          date?: IsoDate;
          category?: string;
          description?: string;
          supplier?: string;
          net_amount?: number | null;
          vat_amount?: number | null;
          vat_rate?: number | null;
          total_amount?: number;
          mileage?: number | null;
          notes?: string;
          invoice_pdf_url?: string | null;
          invoice_pdf_name?: string | null;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "vehicle_costs_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      vehicle_deadlines: {
        Row: {
          id: string;
          vehicle_id: string;
          category: string;
          label: string;
          due_date: IsoDate | null;
          target_mileage: number | null;
          notes: string;
          source_maintenance_id: string | null;
          source_document_id: string | null;
          created_at: IsoTimestamptz;
          updated_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          category: string;
          label: string;
          due_date?: IsoDate | null;
          target_mileage?: number | null;
          notes?: string;
          source_maintenance_id?: string | null;
          source_document_id?: string | null;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          category?: string;
          label?: string;
          due_date?: IsoDate | null;
          target_mileage?: number | null;
          notes?: string;
          source_maintenance_id?: string | null;
          source_document_id?: string | null;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "vehicle_deadlines_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      vehicle_history: {
        Row: {
          id: string;
          vehicle_id: string;
          type: string;
          description: string;
          timestamp: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          type: string;
          description: string;
          timestamp?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          type?: string;
          description?: string;
          timestamp?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "vehicle_history_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      drivers: {
        Row: {
          id: string;
          photo_url: string | null;
          first_name: string;
          last_name: string;
          email: string;
          phone: string;
          date_of_birth: IsoDate | null;
          address: string;
          tax_code: string;
          languages: string[];
          driving_license_number: string;
          driving_license_expiration: IsoDate | null;
          cqc_expiration: IsoDate | null;
          ncc_license_number: string | null;
          ncc_license_expiration: IsoDate | null;
          medical_certificate_expiration: IsoDate | null;
          status: string;
          assigned_vehicle_id: string | null;
          hire_date: IsoDate | null;
          contract_type: string;
          employee_id: string;
          notes: string;
          created_at: IsoTimestamptz;
          updated_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          photo_url?: string | null;
          first_name: string;
          last_name: string;
          email?: string;
          phone?: string;
          date_of_birth?: IsoDate | null;
          address?: string;
          tax_code?: string;
          languages?: string[];
          driving_license_number?: string;
          driving_license_expiration?: IsoDate | null;
          cqc_expiration?: IsoDate | null;
          ncc_license_number?: string | null;
          ncc_license_expiration?: IsoDate | null;
          medical_certificate_expiration?: IsoDate | null;
          status?: string;
          assigned_vehicle_id?: string | null;
          hire_date?: IsoDate | null;
          contract_type?: string;
          employee_id?: string;
          notes?: string;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          photo_url?: string | null;
          first_name?: string;
          last_name?: string;
          email?: string;
          phone?: string;
          date_of_birth?: IsoDate | null;
          address?: string;
          tax_code?: string;
          languages?: string[];
          driving_license_number?: string;
          driving_license_expiration?: IsoDate | null;
          cqc_expiration?: IsoDate | null;
          ncc_license_number?: string | null;
          ncc_license_expiration?: IsoDate | null;
          medical_certificate_expiration?: IsoDate | null;
          status?: string;
          assigned_vehicle_id?: string | null;
          hire_date?: IsoDate | null;
          contract_type?: string;
          employee_id?: string;
          notes?: string;
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "drivers_assigned_vehicle_id_fkey";
            columns: ["assigned_vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_documents: {
        Row: {
          id: string;
          driver_id: string;
          name: string;
          type: string;
          category: string;
          url: string;
          uploaded_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          driver_id: string;
          name: string;
          type: string;
          category: string;
          url: string;
          uploaded_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          driver_id?: string;
          name?: string;
          type?: string;
          category?: string;
          url?: string;
          uploaded_at?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "driver_documents_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_assignments: {
        Row: {
          id: string;
          driver_id: string;
          vehicle_id: string;
          start_date: IsoDate;
          end_date: IsoDate | null;
          notes: string;
        };
        Insert: {
          id?: string;
          driver_id: string;
          vehicle_id: string;
          start_date: IsoDate;
          end_date?: IsoDate | null;
          notes?: string;
        };
        Update: {
          id?: string;
          driver_id?: string;
          vehicle_id?: string;
          start_date?: IsoDate;
          end_date?: IsoDate | null;
          notes?: string;
        };
        Relationships: [
          {
            foreignKeyName: "driver_assignments_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "driver_assignments_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_leaves: {
        Row: {
          id: string;
          driver_id: string;
          type: string;
          start_date: IsoDate;
          end_date: IsoDate;
          status: string;
          notes: string;
        };
        Insert: {
          id?: string;
          driver_id: string;
          type: string;
          start_date: IsoDate;
          end_date: IsoDate;
          status?: string;
          notes?: string;
        };
        Update: {
          id?: string;
          driver_id?: string;
          type?: string;
          start_date?: IsoDate;
          end_date?: IsoDate;
          status?: string;
          notes?: string;
        };
        Relationships: [
          {
            foreignKeyName: "driver_leaves_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["id"];
          },
        ];
      };
      maintenance_records: {
        Row: {
          id: string;
          vehicle_id: string;
          category: string;
          status: string;
          description: string;
          workshop: string;
          completed_date: IsoDate;
          mileage: number;
          labour_cost: number;
          total_cost: number;
          notes: string;
          invoice_pdf_url: string | null;
          invoice_pdf_name: string | null;
          tire_details: Json | null;
          recurrence: Json | null;
          generated_deadline_ids: string[];
          created_at: IsoTimestamptz;
          updated_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          category: string;
          status: string;
          description?: string;
          workshop?: string;
          completed_date: IsoDate;
          mileage: number;
          labour_cost?: number;
          total_cost?: number;
          notes?: string;
          invoice_pdf_url?: string | null;
          invoice_pdf_name?: string | null;
          tire_details?: Json | null;
          recurrence?: Json | null;
          generated_deadline_ids?: string[];
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          vehicle_id?: string;
          category?: string;
          status?: string;
          description?: string;
          workshop?: string;
          completed_date?: IsoDate;
          mileage?: number;
          labour_cost?: number;
          total_cost?: number;
          notes?: string;
          invoice_pdf_url?: string | null;
          invoice_pdf_name?: string | null;
          tire_details?: Json | null;
          recurrence?: Json | null;
          generated_deadline_ids?: string[];
          created_at?: IsoTimestamptz;
          updated_at?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "maintenance_records_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      maintenance_attachments: {
        Row: {
          id: string;
          maintenance_id: string;
          name: string;
          type: string;
          url: string;
          uploaded_at: IsoTimestamptz;
        };
        Insert: {
          id?: string;
          maintenance_id: string;
          name: string;
          type: string;
          url: string;
          uploaded_at?: IsoTimestamptz;
        };
        Update: {
          id?: string;
          maintenance_id?: string;
          name?: string;
          type?: string;
          url?: string;
          uploaded_at?: IsoTimestamptz;
        };
        Relationships: [
          {
            foreignKeyName: "maintenance_attachments_maintenance_id_fkey";
            columns: ["maintenance_id"];
            isOneToOne: false;
            referencedRelation: "maintenance_records";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
