export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          aksi: string
          id: string
          perubahan: Json | null
          record_id: string | null
          tabel: string
          user_id: string | null
          waktu: string
        }
        ComputedFields: never
        Insert: {
          aksi: string
          id?: string
          perubahan?: Json | null
          record_id?: string | null
          tabel: string
          user_id?: string | null
          waktu?: string
        }
        Update: {
          aksi?: string
          id?: string
          perubahan?: Json | null
          record_id?: string | null
          tabel?: string
          user_id?: string | null
          waktu?: string
        }
        Relationships: []
      }
      batch_cartons: {
        Row: {
          batch_id: string
          berat_gram: number
          created_at: string
          created_by: string | null
          id: string
          location_id: string
          status: Database["public"]["Enums"]["carton_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          berat_gram: number
          created_at?: string
          created_by?: string | null
          id?: string
          location_id: string
          status?: Database["public"]["Enums"]["carton_status"]
          updated_at?: string
        }
        Update: {
          batch_id?: string
          berat_gram?: number
          created_at?: string
          created_by?: string | null
          id?: string
          location_id?: string
          status?: Database["public"]["Enums"]["carton_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_cartons_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_cartons_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_costs: {
        Row: {
          batch_id: string
          hpp_per_unit: number
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          hpp_per_unit?: number
        }
        Update: {
          batch_id?: string
          hpp_per_unit?: number
        }
        Relationships: [
          {
            foreignKeyName: "batch_costs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: true
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batches: {
        Row: {
          asal: string
          berat_rata: boolean
          brand_id: string
          catatan_terima: string | null
          created_at: string
          created_by: string | null
          id: string
          nomor_batch: string
          product_id: string
          receipt_item_id: string | null
          status: Database["public"]["Enums"]["batch_status"]
          suhu_terima_c: number | null
          supplier_id: string | null
          tgl_kedaluwarsa: string
          tgl_produksi: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asal?: string
          berat_rata?: boolean
          brand_id: string
          catatan_terima?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nomor_batch: string
          product_id: string
          receipt_item_id?: string | null
          status?: Database["public"]["Enums"]["batch_status"]
          suhu_terima_c?: number | null
          supplier_id?: string | null
          tgl_kedaluwarsa: string
          tgl_produksi?: string | null
          updated_at?: string
        }
        Update: {
          asal?: string
          berat_rata?: boolean
          brand_id?: string
          catatan_terima?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nomor_batch?: string
          product_id?: string
          receipt_item_id?: string | null
          status?: Database["public"]["Enums"]["batch_status"]
          suhu_terima_c?: number | null
          supplier_id?: string | null
          tgl_kedaluwarsa?: string
          tgl_produksi?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batches_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "batches_receipt_item_id_fkey"
            columns: ["receipt_item_id"]
            isOneToOne: false
            referencedRelation: "goods_receipt_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          id: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          id: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
      customer_prices: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          harga: number
          id: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          harga: number
          id?: string
          product_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          harga?: number
          id?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_prices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      customer_sites: {
        Row: {
          aktif: boolean
          alamat: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          alamat?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          alamat?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          nama?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_sites_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          aktif: boolean
          alamat: string | null
          boleh_diingatkan: boolean
          created_at: string
          created_by: string | null
          id: string
          limit_kredit: number
          nama: string
          price_list_id: string | null
          sales_user_id: string | null
          telp: string | null
          tempo_hari: number
          tipe: Database["public"]["Enums"]["customer_type"]
          updated_at: string
          wa_nomor: string | null
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          alamat?: string | null
          boleh_diingatkan?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          limit_kredit?: number
          nama: string
          price_list_id?: string | null
          sales_user_id?: string | null
          telp?: string | null
          tempo_hari?: number
          tipe?: Database["public"]["Enums"]["customer_type"]
          updated_at?: string
          wa_nomor?: string | null
        }
        Update: {
          aktif?: boolean
          alamat?: string | null
          boleh_diingatkan?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          limit_kredit?: number
          nama?: string
          price_list_id?: string | null
          sales_user_id?: string | null
          telp?: string | null
          tempo_hari?: number
          tipe?: Database["public"]["Enums"]["customer_type"]
          updated_at?: string
          wa_nomor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_notes: {
        Row: {
          batal_alasan: string | null
          batal_at: string | null
          batal_by: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          nomor: string
          order_id: string
          site_id: string | null
          status: Database["public"]["Enums"]["doc_status"]
          tgl: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          nomor: string
          order_id: string
          site_id?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          tgl: string
          updated_at?: string
        }
        Update: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          nomor?: string
          order_id?: string
          site_id?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          tgl?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_notes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_notes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_notes_site_fkey"
            columns: ["site_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customer_sites"
            referencedColumns: ["id", "customer_id"]
          },
        ]
      }
      document_sequences: {
        Row: {
          created_at: string
          created_by: string | null
          doc_type: Database["public"]["Enums"]["document_type"]
          id: string
          last_value: number
          tahun: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          doc_type: Database["public"]["Enums"]["document_type"]
          id?: string
          last_value?: number
          tahun: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          doc_type?: Database["public"]["Enums"]["document_type"]
          id?: string
          last_value?: number
          tahun?: number
          updated_at?: string
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          id: string
          jenis: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          jenis?: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          jenis?: string
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          batal_alasan: string | null
          bukti_path: string | null
          catatan: string | null
          category_id: string
          created_at: string
          created_by: string | null
          id: string
          jumlah: number
          penerima: string | null
          status: Database["public"]["Enums"]["doc_status"]
          tgl: string
          updated_at: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          batal_alasan?: string | null
          bukti_path?: string | null
          catatan?: string | null
          category_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          jumlah: number
          penerima?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          tgl: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          batal_alasan?: string | null
          bukti_path?: string | null
          catatan?: string | null
          category_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          jumlah?: number
          penerima?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          tgl?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      goods_receipt_items: {
        Row: {
          berat_karton_gram: number[] | null
          berat_rata: boolean
          brand_id: string
          catatan: string | null
          created_at: string
          created_by: string | null
          id: string
          kondisi_kemasan: Database["public"]["Enums"]["kondisi_kemasan"]
          location_id: string
          nomor_batch: string
          po_item_id: string | null
          product_id: string
          qty_diterima_dasar: number
          qty_ditolak_dasar: number
          receipt_id: string
          suhu_terima_c: number | null
          tgl_kedaluwarsa: string
          tgl_produksi: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          berat_karton_gram?: number[] | null
          berat_rata?: boolean
          brand_id: string
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kondisi_kemasan?: Database["public"]["Enums"]["kondisi_kemasan"]
          location_id: string
          nomor_batch: string
          po_item_id?: string | null
          product_id: string
          qty_diterima_dasar: number
          qty_ditolak_dasar?: number
          receipt_id: string
          suhu_terima_c?: number | null
          tgl_kedaluwarsa: string
          tgl_produksi?: string | null
          updated_at?: string
        }
        Update: {
          berat_karton_gram?: number[] | null
          berat_rata?: boolean
          brand_id?: string
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kondisi_kemasan?: Database["public"]["Enums"]["kondisi_kemasan"]
          location_id?: string
          nomor_batch?: string
          po_item_id?: string | null
          product_id?: string
          qty_diterima_dasar?: number
          qty_ditolak_dasar?: number
          receipt_id?: string
          suhu_terima_c?: number | null
          tgl_kedaluwarsa?: string
          tgl_produksi?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goods_receipt_items_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_po_item_id_fkey"
            columns: ["po_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "goods_receipt_items_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "goods_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipt_items_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "v_supplier_payables"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      goods_receipts: {
        Row: {
          batal_alasan: string | null
          batal_at: string | null
          batal_by: string | null
          catatan: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          id: string
          no_surat_jalan_pemasok: string | null
          nomor: string | null
          po_id: string | null
          status: Database["public"]["Enums"]["receipt_status"]
          supplier_id: string
          tgl: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          catatan?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          no_surat_jalan_pemasok?: string | null
          nomor?: string | null
          po_id?: string | null
          status?: Database["public"]["Enums"]["receipt_status"]
          supplier_id: string
          tgl?: string
          updated_at?: string
        }
        Update: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          catatan?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          no_surat_jalan_pemasok?: string | null
          nomor?: string | null
          po_id?: string | null
          status?: Database["public"]["Enums"]["receipt_status"]
          supplier_id?: string
          tgl?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goods_receipts_po_id_fkey"
            columns: ["po_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goods_receipts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          berat_gram: number
          created_at: string
          created_by: string | null
          deskripsi: string
          harga_satuan: number
          id: string
          invoice_id: string
          jumlah: number
          nomor_batch: string | null
          pick_id: string | null
          pricing_unit: Database["public"]["Enums"]["pricing_unit_t"]
          product_id: string
          qty_dasar: number
        }
        ComputedFields: never
        Insert: {
          berat_gram?: number
          created_at?: string
          created_by?: string | null
          deskripsi: string
          harga_satuan: number
          id?: string
          invoice_id: string
          jumlah: number
          nomor_batch?: string | null
          pick_id?: string | null
          pricing_unit: Database["public"]["Enums"]["pricing_unit_t"]
          product_id: string
          qty_dasar: number
        }
        Update: {
          berat_gram?: number
          created_at?: string
          created_by?: string | null
          deskripsi?: string
          harga_satuan?: number
          id?: string
          invoice_id?: string
          jumlah?: number
          nomor_batch?: string | null
          pick_id?: string | null
          pricing_unit?: Database["public"]["Enums"]["pricing_unit_t"]
          product_id?: string
          qty_dasar?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance_internal"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "invoice_items_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "picks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      invoices: {
        Row: {
          batal_alasan: string | null
          batal_at: string | null
          batal_by: string | null
          catatan: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          delivery_note_id: string | null
          dpp: number
          id: string
          is_pkp: boolean
          jatuh_tempo: string
          jenis_jasa: string | null
          nomor: string
          order_id: string | null
          ppn: number
          saldo_awal: boolean
          sales_user_id: string | null
          site_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          subtotal: number
          tgl: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          delivery_note_id?: string | null
          dpp?: number
          id?: string
          is_pkp?: boolean
          jatuh_tempo: string
          jenis_jasa?: string | null
          nomor: string
          order_id?: string | null
          ppn?: number
          saldo_awal?: boolean
          sales_user_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal: number
          tgl: string
          total: number
          updated_at?: string
        }
        Update: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          delivery_note_id?: string | null
          dpp?: number
          id?: string
          is_pkp?: boolean
          jatuh_tempo?: string
          jenis_jasa?: string | null
          nomor?: string
          order_id?: string | null
          ppn?: number
          saldo_awal?: boolean
          sales_user_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          tgl?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "delivery_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_site_fkey"
            columns: ["site_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customer_sites"
            referencedColumns: ["id", "customer_id"]
          },
        ]
      }
      line_costs: {
        Row: {
          biaya_angkut: number
          harga_per_unit: number | null
          hpp_total: number | null
          ref_id: string
          ref_type: string
        }
        ComputedFields: never
        Insert: {
          biaya_angkut?: number
          harga_per_unit?: number | null
          hpp_total?: number | null
          ref_id: string
          ref_type: string
        }
        Update: {
          biaya_angkut?: number
          harga_per_unit?: number | null
          hpp_total?: number | null
          ref_id?: string
          ref_type?: string
        }
        Relationships: []
      }
      locations: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          id: string
          kode: string
          nama: string
          tipe: Database["public"]["Enums"]["location_type"]
          updated_at: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kode: string
          nama: string
          tipe?: Database["public"]["Enums"]["location_type"]
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kode?: string
          nama?: string
          tipe?: Database["public"]["Enums"]["location_type"]
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          id: string
          isi: string
          kode: string
          nama: string
          updated_at: string
          urutan: number
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          isi: string
          kode: string
          nama: string
          updated_at?: string
          urutan?: number
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          isi?: string
          kode?: string
          nama?: string
          updated_at?: string
          urutan?: number
        }
        Relationships: []
      }
      payment_allocations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string
          jumlah: number
          payment_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id: string
          jumlah: number
          payment_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string
          jumlah?: number
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "payment_allocations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance_internal"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_reminders: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          dikonfirmasi_terkirim_at: string
          id: string
          invoice_id: string | null
          isi_final: string
          template_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          dikonfirmasi_terkirim_at?: string
          id?: string
          invoice_id?: string | null
          isi_final: string
          template_id?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          dikonfirmasi_terkirim_at?: string
          id?: string
          invoice_id?: string | null
          isi_final?: string
          template_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_reminders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reminders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reminders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "payment_reminders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance_internal"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "payment_reminders_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          batal_alasan: string | null
          batal_at: string | null
          batal_by: string | null
          bukti_path: string | null
          catatan: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          jumlah: number
          metode: Database["public"]["Enums"]["payment_method"]
          nomor: string
          status: Database["public"]["Enums"]["doc_status"]
          tgl: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          bukti_path?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          jumlah: number
          metode: Database["public"]["Enums"]["payment_method"]
          nomor: string
          status?: Database["public"]["Enums"]["doc_status"]
          tgl: string
          updated_at?: string
        }
        Update: {
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          bukti_path?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          jumlah?: number
          metode?: Database["public"]["Enums"]["payment_method"]
          nomor?: string
          status?: Database["public"]["Enums"]["doc_status"]
          tgl?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      picks: {
        Row: {
          alasan_ganti_batch: string | null
          batal: boolean
          batch_id: string
          berat_gram: number
          carton_id: string | null
          created_at: string
          created_by: string | null
          delivery_note_id: string
          id: string
          location_id: string
          order_item_id: string
          qty_dasar: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alasan_ganti_batch?: string | null
          batal?: boolean
          batch_id: string
          berat_gram?: number
          carton_id?: string | null
          created_at?: string
          created_by?: string | null
          delivery_note_id: string
          id?: string
          location_id: string
          order_item_id: string
          qty_dasar: number
          updated_at?: string
        }
        Update: {
          alasan_ganti_batch?: string | null
          batal?: boolean
          batch_id?: string
          berat_gram?: number
          carton_id?: string | null
          created_at?: string
          created_by?: string | null
          delivery_note_id?: string
          id?: string
          location_id?: string
          order_item_id?: string
          qty_dasar?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "picks_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "picks_carton_id_fkey"
            columns: ["carton_id"]
            isOneToOne: false
            referencedRelation: "batch_cartons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "picks_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "delivery_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "picks_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "picks_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "sales_order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      price_list_items: {
        Row: {
          created_at: string
          created_by: string | null
          harga: number
          id: string
          price_list_id: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          harga: number
          id?: string
          price_list_id: string
          product_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          harga?: number
          id?: string
          price_list_id?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_list_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      price_lists: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          id: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_brands: {
        Row: {
          brand_id: string
          created_at: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          product_id: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_brands_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_brands_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_brands_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      product_costs: {
        Row: {
          harga_beli_terakhir: number | null
          hpp_per_unit: number
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          harga_beli_terakhir?: number | null
          hpp_per_unit?: number
          product_id: string
          updated_at?: string
        }
        Update: {
          harga_beli_terakhir?: number | null
          hpp_per_unit?: number
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_costs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_costs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      product_uoms: {
        Row: {
          created_at: string
          created_by: string | null
          faktor_ke_dasar: number
          id: string
          nama: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          faktor_ke_dasar: number
          id?: string
          nama: string
          product_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          faktor_ke_dasar?: number
          id?: string
          nama?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_uoms_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_uoms_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      products: {
        Row: {
          aktif: boolean
          base_uom: string
          category_id: string | null
          created_at: string
          created_by: string | null
          halal_no: string | null
          id: string
          izin_edar_bpom: string | null
          min_stock: number
          nama: string
          pricing_unit: Database["public"]["Enums"]["pricing_unit_t"]
          shelf_life_days: number | null
          sku: string
          stok_awal_selesai: boolean
          tracking: Database["public"]["Enums"]["tracking_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          base_uom?: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          halal_no?: string | null
          id?: string
          izin_edar_bpom?: string | null
          min_stock?: number
          nama: string
          pricing_unit?: Database["public"]["Enums"]["pricing_unit_t"]
          shelf_life_days?: number | null
          sku: string
          stok_awal_selesai?: boolean
          tracking?: Database["public"]["Enums"]["tracking_type"]
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          base_uom?: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          halal_no?: string | null
          id?: string
          izin_edar_bpom?: string | null
          min_stock?: number
          nama?: string
          pricing_unit?: Database["public"]["Enums"]["pricing_unit_t"]
          shelf_life_days?: number | null
          sku?: string
          stok_awal_selesai?: boolean
          tracking?: Database["public"]["Enums"]["tracking_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          email: string | null
          harus_ganti_sandi: boolean
          id: string
          nama: string
          peran: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          harus_ganti_sandi?: boolean
          id?: string
          nama: string
          peran: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          harus_ganti_sandi?: boolean
          id?: string
          nama?: string
          peran?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      purchase_order_items: {
        Row: {
          brand_id: string
          created_at: string
          created_by: string | null
          id: string
          po_id: string
          product_id: string
          qty_pesan_dasar: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          po_id: string
          product_id: string
          qty_pesan_dasar: number
          updated_at?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          po_id?: string
          product_id?: string
          qty_pesan_dasar?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_po_id_fkey"
            columns: ["po_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          catatan: string | null
          created_at: string
          created_by: string | null
          id: string
          nomor: string | null
          status: Database["public"]["Enums"]["po_status"]
          supplier_id: string
          tgl: string
          tgl_perkiraan_tiba: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nomor?: string | null
          status?: Database["public"]["Enums"]["po_status"]
          supplier_id: string
          tgl?: string
          tgl_perkiraan_tiba?: string | null
          updated_at?: string
        }
        Update: {
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nomor?: string | null
          status?: Database["public"]["Enums"]["po_status"]
          supplier_id?: string
          tgl?: string
          tgl_perkiraan_tiba?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_order_items: {
        Row: {
          alasan_harga: string | null
          brand_id: string
          catatan: string | null
          created_at: string
          created_by: string | null
          estimasi_berat_gram: number | null
          harga_satuan: number
          harga_standar: number | null
          id: string
          order_id: string
          pricing_unit: Database["public"]["Enums"]["pricing_unit_t"]
          product_id: string
          qty_dasar: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alasan_harga?: string | null
          brand_id: string
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          estimasi_berat_gram?: number | null
          harga_satuan: number
          harga_standar?: number | null
          id?: string
          order_id: string
          pricing_unit: Database["public"]["Enums"]["pricing_unit_t"]
          product_id: string
          qty_dasar: number
          updated_at?: string
        }
        Update: {
          alasan_harga?: string | null
          brand_id?: string
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          estimasi_berat_gram?: number | null
          harga_satuan?: number
          harga_standar?: number | null
          id?: string
          order_id?: string
          pricing_unit?: Database["public"]["Enums"]["pricing_unit_t"]
          product_id?: string
          qty_dasar?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_order_items_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      sales_orders: {
        Row: {
          alasan_flag: string | null
          batal_alasan: string | null
          catatan: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          disetujui_at: string | null
          disetujui_oleh: string | null
          flag_kredit: boolean
          id: string
          nomor: string | null
          sales_user_id: string | null
          site_id: string | null
          status: Database["public"]["Enums"]["order_status"]
          tgl: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alasan_flag?: string | null
          batal_alasan?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          disetujui_at?: string | null
          disetujui_oleh?: string | null
          flag_kredit?: boolean
          id?: string
          nomor?: string | null
          sales_user_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          tgl?: string
          updated_at?: string
        }
        Update: {
          alasan_flag?: string | null
          batal_alasan?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          disetujui_at?: string | null
          disetujui_oleh?: string | null
          flag_kredit?: boolean
          id?: string
          nomor?: string | null
          sales_user_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          tgl?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_orders_site_fkey"
            columns: ["site_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customer_sites"
            referencedColumns: ["id", "customer_id"]
          },
        ]
      }
      sales_return_items: {
        Row: {
          berat_gram: number
          created_at: string
          created_by: string | null
          id: string
          invoice_item_id: string
          nasib: Database["public"]["Enums"]["return_fate"]
          nilai: number
          qty_dasar: number
          return_id: string
        }
        ComputedFields: never
        Insert: {
          berat_gram?: number
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_item_id: string
          nasib: Database["public"]["Enums"]["return_fate"]
          nilai: number
          qty_dasar: number
          return_id: string
        }
        Update: {
          berat_gram?: number
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_item_id?: string
          nasib?: Database["public"]["Enums"]["return_fate"]
          nilai?: number
          qty_dasar?: number
          return_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_return_items_invoice_item_id_fkey"
            columns: ["invoice_item_id"]
            isOneToOne: false
            referencedRelation: "invoice_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_return_items_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "sales_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_returns: {
        Row: {
          alasan: Database["public"]["Enums"]["return_reason"]
          batal_alasan: string | null
          batal_at: string | null
          batal_by: string | null
          catatan: string | null
          created_at: string
          created_by: string | null
          credit_note_nomor: string
          customer_id: string
          id: string
          invoice_id: string
          nilai: number
          ppn: number
          status: Database["public"]["Enums"]["doc_status"]
          tgl: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alasan: Database["public"]["Enums"]["return_reason"]
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          credit_note_nomor: string
          customer_id: string
          id?: string
          invoice_id: string
          nilai: number
          ppn?: number
          status?: Database["public"]["Enums"]["doc_status"]
          tgl: string
          total: number
          updated_at?: string
        }
        Update: {
          alasan?: Database["public"]["Enums"]["return_reason"]
          batal_alasan?: string | null
          batal_at?: string | null
          batal_by?: string | null
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          credit_note_nomor?: string
          customer_id?: string
          id?: string
          invoice_id?: string
          nilai?: number
          ppn?: number
          status?: Database["public"]["Enums"]["doc_status"]
          tgl?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_returns_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_returns_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_returns_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "sales_returns_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_invoice_balance_internal"
            referencedColumns: ["invoice_id"]
          },
        ]
      }
      settings: {
        Row: {
          alamat: string
          ambang_tunggakan_hari: number
          ambang_umur_kuning_hari: number
          ambang_umur_merah_hari: number
          batas_diskon_persen: number
          batas_stok_belum_tercatat_rp: number
          created_at: string
          created_by: string | null
          dpp_faktor_pembilang: number
          dpp_faktor_penyebut: number
          id: string
          info_pembayaran: string
          is_pkp: boolean
          logo_url: string | null
          nama_usaha: string
          npwp: string | null
          prefix_credit_note: string
          prefix_faktur: string
          prefix_order: string
          prefix_pembayaran: string
          prefix_penerimaan: string
          prefix_po: string
          prefix_surat_jalan: string
          singleton: boolean
          stok_belum_tercatat_sampai: string | null
          suhu_maks_terima_c: number
          tarif_pph_final_permil: number
          tarif_ppn_persen: number
          telp: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alamat?: string
          ambang_tunggakan_hari?: number
          ambang_umur_kuning_hari?: number
          ambang_umur_merah_hari?: number
          batas_diskon_persen?: number
          batas_stok_belum_tercatat_rp?: number
          created_at?: string
          created_by?: string | null
          dpp_faktor_pembilang?: number
          dpp_faktor_penyebut?: number
          id?: string
          info_pembayaran?: string
          is_pkp?: boolean
          logo_url?: string | null
          nama_usaha?: string
          npwp?: string | null
          prefix_credit_note?: string
          prefix_faktur?: string
          prefix_order?: string
          prefix_pembayaran?: string
          prefix_penerimaan?: string
          prefix_po?: string
          prefix_surat_jalan?: string
          singleton?: boolean
          stok_belum_tercatat_sampai?: string | null
          suhu_maks_terima_c?: number
          tarif_pph_final_permil?: number
          tarif_ppn_persen?: number
          telp?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          alamat?: string
          ambang_tunggakan_hari?: number
          ambang_umur_kuning_hari?: number
          ambang_umur_merah_hari?: number
          batas_diskon_persen?: number
          batas_stok_belum_tercatat_rp?: number
          created_at?: string
          created_by?: string | null
          dpp_faktor_pembilang?: number
          dpp_faktor_penyebut?: number
          id?: string
          info_pembayaran?: string
          is_pkp?: boolean
          logo_url?: string | null
          nama_usaha?: string
          npwp?: string | null
          prefix_credit_note?: string
          prefix_faktur?: string
          prefix_order?: string
          prefix_pembayaran?: string
          prefix_penerimaan?: string
          prefix_po?: string
          prefix_surat_jalan?: string
          singleton?: boolean
          stok_belum_tercatat_sampai?: string | null
          suhu_maks_terima_c?: number
          tarif_pph_final_permil?: number
          tarif_ppn_persen?: number
          telp?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          batch_id: string
          berat_gram: number
          catatan: string | null
          created_at: string
          created_by: string | null
          id: string
          jenis: Database["public"]["Enums"]["movement_type"]
          location_id: string
          qty_dasar: number
          ref_id: string | null
          ref_type: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          berat_gram?: number
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jenis: Database["public"]["Enums"]["movement_type"]
          location_id: string
          qty_dasar: number
          ref_id?: string | null
          ref_type?: string | null
        }
        Update: {
          batch_id?: string
          berat_gram?: number
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jenis?: Database["public"]["Enums"]["movement_type"]
          location_id?: string
          qty_dasar?: number
          ref_id?: string | null
          ref_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_bills: {
        Row: {
          contract_id: string
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string
          jumlah_tetap: number
          jumlah_volume: number
          periode: string
          qty: number
          total: number
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id: string
          jumlah_tetap: number
          jumlah_volume: number
          periode: string
          qty?: number
          total: number
        }
        Update: {
          contract_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string
          jumlah_tetap?: number
          jumlah_volume?: number
          periode?: string
          qty?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "storage_bills_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "storage_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_bills_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: true
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_bills_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: true
            referencedRelation: "v_invoice_balance"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "storage_bills_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: true
            referencedRelation: "v_invoice_balance_internal"
            referencedColumns: ["invoice_id"]
          },
        ]
      }
      storage_contracts: {
        Row: {
          aktif: boolean
          catatan: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          nama: string
          satuan: string
          tarif_per_satuan: number
          tarif_tetap: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          nama: string
          satuan?: string
          tarif_per_satuan?: number
          tarif_tetap?: number
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          nama?: string
          satuan?: string
          tarif_per_satuan?: number
          tarif_tetap?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_contracts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          aktif: boolean
          alamat: string | null
          created_at: string
          created_by: string | null
          id: string
          kontak: string | null
          nama: string
          telp: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          alamat?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kontak?: string | null
          nama: string
          telp?: string | null
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          alamat?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kontak?: string | null
          nama?: string
          telp?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      transport_trips: {
        Row: {
          asal: string | null
          bbm: number
          biaya_lain: number
          catatan: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          fee: number
          id: string
          invoice_id: string
          sopir: string | null
          tagihan: number
          tgl: string
          tujuan: string | null
          uang_jalan: number
          updated_at: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          asal?: string | null
          bbm?: number
          biaya_lain?: number
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          fee?: number
          id?: string
          invoice_id: string
          sopir?: string | null
          tagihan: number
          tgl: string
          tujuan?: string | null
          uang_jalan?: number
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          asal?: string | null
          bbm?: number
          biaya_lain?: number
          catatan?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          fee?: number
          id?: string
          invoice_id?: string
          sopir?: string | null
          tagihan?: number
          tgl?: string
          tujuan?: string | null
          uang_jalan?: number
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_trips_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_trips_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: true
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_trips_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: true
            referencedRelation: "v_invoice_balance"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "transport_trips_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: true
            referencedRelation: "v_invoice_balance_internal"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "transport_trips_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      unrecorded_stock_log: {
        Row: {
          alasan: string
          batch_id: string
          berat_gram: number
          created_at: string
          created_by: string | null
          delivery_note_id: string
          hpp_perkiraan: number
          id: string
          nilai_jual: number
          order_item_id: string
          pick_id: string
          product_id: string
          qty_dasar: number
        }
        ComputedFields: never
        Insert: {
          alasan: string
          batch_id: string
          berat_gram?: number
          created_at?: string
          created_by?: string | null
          delivery_note_id: string
          hpp_perkiraan: number
          id?: string
          nilai_jual: number
          order_item_id: string
          pick_id: string
          product_id: string
          qty_dasar: number
        }
        Update: {
          alasan?: string
          batch_id?: string
          berat_gram?: number
          created_at?: string
          created_by?: string | null
          delivery_note_id?: string
          hpp_perkiraan?: number
          id?: string
          nilai_jual?: number
          order_item_id?: string
          pick_id?: string
          product_id?: string
          qty_dasar?: number
        }
        Relationships: [
          {
            foreignKeyName: "unrecorded_stock_log_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unrecorded_stock_log_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "delivery_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unrecorded_stock_log_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "sales_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unrecorded_stock_log_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "picks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unrecorded_stock_log_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unrecorded_stock_log_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      vehicles: {
        Row: {
          aktif: boolean
          created_at: string
          created_by: string | null
          id: string
          nama: string
          plat: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama: string
          plat?: string | null
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nama?: string
          plat?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      warehouses: {
        Row: {
          aktif: boolean
          alamat: string | null
          created_at: string
          created_by: string | null
          id: string
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          alamat?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nama: string
          updated_at?: string
        }
        Update: {
          aktif?: boolean
          alamat?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_customer_credit: {
        Row: {
          customer_id: string | null
          saldo_lebih_bayar: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      v_expiring_batches: {
        Row: {
          batch_id: string | null
          batch_status: Database["public"]["Enums"]["batch_status"] | null
          dapat_dijual: boolean | null
          level_umur: string | null
          location_id: string | null
          lokasi: string | null
          lokasi_tipe: Database["public"]["Enums"]["location_type"] | null
          nomor_batch: string | null
          product_id: string | null
          produk: string | null
          saldo_berat_gram: number | null
          saldo_dasar: number | null
          sisa_hari: number | null
          sku: string | null
          tgl_kedaluwarsa: string | null
          tracking: Database["public"]["Enums"]["tracking_type"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      v_invoice_balance: {
        Row: {
          customer_id: string | null
          dibayar: number | null
          hari_terlambat: number | null
          invoice_id: string | null
          jatuh_tempo: string | null
          kredit_retur: number | null
          nomor: string | null
          saldo_awal: boolean | null
          sales_user_id: string | null
          sisa: number | null
          site_id: string | null
          status: Database["public"]["Enums"]["invoice_status"] | null
          tgl: string | null
          total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_site_fkey"
            columns: ["site_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customer_sites"
            referencedColumns: ["id", "customer_id"]
          },
        ]
      }
      v_invoice_balance_internal: {
        Row: {
          customer_id: string | null
          hari_terlambat: number | null
          invoice_id: string | null
          sisa: number | null
          total: number | null
        }
        ComputedFields: never
        Insert: {
          customer_id?: string | null
          hari_terlambat?: never
          invoice_id?: string | null
          sisa?: never
          total?: number | null
        }
        Update: {
          customer_id?: string | null
          hari_terlambat?: never
          invoice_id?: string | null
          sisa?: never
          total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      v_receivable_aging: {
        Row: {
          belum_jatuh_tempo: number | null
          customer_id: string | null
          hari_0_7: number | null
          hari_15_30: number | null
          hari_8_14: number | null
          hari_di_atas_30: number | null
          jumlah_faktur: number | null
          pelanggan: string | null
          terlambat_maks: number | null
          total_sisa: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      v_sales_profit: {
        Row: {
          customer_id: string | null
          hpp: number | null
          invoice_id: string | null
          jenis: string | null
          laba: number | null
          omzet: number | null
          product_id: string | null
          tgl: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_service_profit: {
        Row: {
          biaya_langsung: number | null
          customer_id: string | null
          invoice_id: string | null
          jenis: string | null
          pendapatan: number | null
          tgl: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_stock_balance: {
        Row: {
          batch_id: string | null
          batch_status: Database["public"]["Enums"]["batch_status"] | null
          brand_id: string | null
          dapat_dijual: boolean | null
          level_umur: string | null
          location_id: string | null
          lokasi: string | null
          lokasi_tipe: Database["public"]["Enums"]["location_type"] | null
          merek: string | null
          nomor_batch: string | null
          product_id: string | null
          produk: string | null
          saldo_berat_gram: number | null
          saldo_dasar: number | null
          sisa_hari: number | null
          sku: string | null
          tgl_kedaluwarsa: string | null
          tracking: Database["public"]["Enums"]["tracking_type"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "batches_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_brand: {
        Row: {
          berat_dapat_dijual_gram: number | null
          brand_id: string | null
          merek: string | null
          merek_aktif: boolean | null
          product_id: string | null
          saldo_berat_gram: number | null
          saldo_dapat_dijual: number | null
          saldo_dasar: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "product_brands_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_brands_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_brands_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
        ]
      }
      v_stock_losses: {
        Row: {
          batch_id: string | null
          catatan: string | null
          jenis: Database["public"]["Enums"]["movement_type"] | null
          nilai_rugi: number | null
          product_id: string | null
          tgl: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_product"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_product: {
        Row: {
          aktif: boolean | null
          batch_kuning: number | null
          batch_merah: number | null
          berat_dapat_dijual_gram: number | null
          di_bawah_minimum: boolean | null
          min_stock: number | null
          product_id: string | null
          produk: string | null
          saldo_berat_gram: number | null
          saldo_dapat_dijual: number | null
          saldo_dasar: number | null
          sku: string | null
          tracking: Database["public"]["Enums"]["tracking_type"] | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_supplier_payables: {
        Row: {
          nomor: string | null
          receipt_id: string | null
          supplier_id: string | null
          tgl: string | null
          total_tagihan: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "goods_receipts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      adjust_stock: {
        Args: {
          p_alasan: string
          p_batch: string
          p_carton_ids: string[]
          p_jenis: Database["public"]["Enums"]["movement_type"]
          p_location: string
          p_qty_delta: number
        }
        Returns: undefined
      }
      allocate_payment: {
        Args: { p_alloc: Json; p_payment: string }
        Returns: undefined
      }
      approve_sales_order: { Args: { p_order: string }; Returns: undefined }
      attach_standard_triggers: {
        Args: { p_table: unknown }
        Returns: undefined
      }
      auth_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      build_reminder_context: { Args: { p_customer: string }; Returns: Json }
      cancel_document: {
        Args: { p_alasan: string; p_id: string; p_type: string }
        Returns: undefined
      }
      catat_saldo_piutang_awal: {
        Args: {
          p_catatan?: string
          p_customer: string
          p_jatuh_tempo?: string
          p_jumlah: number
          p_site?: string
          p_tgl: string
        }
        Returns: string
      }
      catat_trip_ekspedisi: {
        Args: {
          p_asal: string
          p_bbm?: number
          p_biaya_lain?: number
          p_catatan?: string
          p_customer: string
          p_fee?: number
          p_jatuh_tempo?: string
          p_sopir: string
          p_tagihan: number
          p_tgl: string
          p_tujuan: string
          p_uang_jalan?: number
          p_vehicle: string
        }
        Returns: string
      }
      confirm_goods_receipt: {
        Args: { p_receipt_id: string }
        Returns: undefined
      }
      confirm_picks: {
        Args: { p_order: string; p_picks: Json }
        Returns: string
      }
      create_sales_return: {
        Args: {
          p_alasan: Database["public"]["Enums"]["return_reason"]
          p_catatan?: string
          p_invoice: string
          p_items: Json
        }
        Returns: string
      }
      customer_exposure: {
        Args: { p_customer: string }
        Returns: Record<string, unknown>
      }
      expire_batches: { Args: Record<PropertyKey, never>; Returns: number }
      has_role: {
        Args: { p: Database["public"]["Enums"]["user_role"][] }
        Returns: boolean
      }
      invoice_sisa: { Args: { p_invoice: string }; Returns: number }
      issue_invoice: { Args: { p_delivery_note: string }; Returns: string }
      line_total: {
        Args: {
          p_berat_gram: number
          p_factor: number
          p_harga: number
          p_qty_dasar: number
          p_unit: Database["public"]["Enums"]["pricing_unit_t"]
        }
        Returns: number
      }
      lock_batch: {
        Args: { p_batch: string }
        Returns: {
          asal: string
          berat_rata: boolean
          brand_id: string
          catatan_terima: string | null
          created_at: string
          created_by: string | null
          id: string
          nomor_batch: string
          product_id: string
          receipt_item_id: string | null
          status: Database["public"]["Enums"]["batch_status"]
          suhu_terima_c: number | null
          supplier_id: string | null
          tgl_kedaluwarsa: string
          tgl_produksi: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_password_changed: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      move_stock: {
        Args: {
          p_batch: string
          p_carton_ids: string[]
          p_catatan?: string
          p_from: string
          p_qty: number
          p_to: string
        }
        Returns: undefined
      }
      next_document_number: {
        Args: { p_type: Database["public"]["Enums"]["document_type"] }
        Returns: string
      }
      pack_factor: { Args: { p_product: string }; Returns: number }
      payment_unallocated: { Args: { p_payment: string }; Returns: number }
      place_purchase_order: { Args: { p_po: string }; Returns: undefined }
      receipt_item_nilai: { Args: { p_item: string }; Returns: number }
      receipt_item_price: { Args: { p_item: string }; Returns: number }
      receive_and_pick: {
        Args: { p_lines: Json; p_order: string; p_picks?: Json }
        Returns: string
      }
      record_payment: {
        Args: {
          p_alloc: Json
          p_catatan?: string
          p_customer: string
          p_jumlah: number
          p_metode: Database["public"]["Enums"]["payment_method"]
          p_tgl: string
        }
        Returns: string
      }
      record_unrecorded_stock: {
        Args: {
          p_dn: string
          p_it: Omit<
            Database["public"]["Tables"]["sales_order_items"]["Row"],
            Database["public"]["Tables"]["sales_order_items"]["ComputedFields"]
          >
          p_prod: Omit<
            Database["public"]["Tables"]["products"]["Row"],
            Database["public"]["Tables"]["products"]["ComputedFields"]
          >
          p_spec: Json
        }
        Returns: Json
      }
      refresh_batch_status: { Args: { p_batch: string }; Returns: undefined }
      refresh_invoice_status: {
        Args: { p_invoice: string }
        Returns: undefined
      }
      refresh_po_status: { Args: { p_po: string }; Returns: undefined }
      require_role: {
        Args: { p: Database["public"]["Enums"]["user_role"][] }
        Returns: undefined
      }
      resolve_price: {
        Args: { p_customer: string; p_product: string }
        Returns: number
      }
      set_cost: {
        Args: {
          p_biaya_angkut?: number
          p_harga: number
          p_ref_id: string
          p_ref_type: string
        }
        Returns: undefined
      }
      stock_at: {
        Args: { p_batch: string; p_loc: string }
        Returns: Record<string, unknown>
      }
      submit_sales_order: {
        Args: { p_order: string }
        Returns: Database["public"]["Enums"]["order_status"]
      }
      suggest_fefo_picks: {
        Args: { p_order_item: string }
        Returns: {
          batch_id: string
          berat_gram: number
          carton_id: string
          kurang: number
          location_id: string
          nomor_batch: string
          qty_dasar: number
          tgl_kedaluwarsa: string
        }[]
      }
      terbit_tagihan_sewa: {
        Args: {
          p_catatan?: string
          p_contract: string
          p_jatuh_tempo?: string
          p_periode: string
          p_qty?: number
        }
        Returns: string
      }
      today_local: { Args: Record<PropertyKey, never>; Returns: string }
      unit_amount: {
        Args: {
          p_berat: number
          p_hpp: number
          p_prod: Omit<
            Database["public"]["Tables"]["products"]["Row"],
            Database["public"]["Tables"]["products"]["ComputedFields"]
          >
          p_qty: number
        }
        Returns: number
      }
    }
    Enums: {
      batch_status: "aktif" | "karantina" | "habis" | "dibuang"
      carton_status: "tersedia" | "terjual" | "dibuang"
      customer_type:
        | "reseller"
        | "agen"
        | "restoran"
        | "kafe"
        | "toko"
        | "katering"
        | "lainnya"
      doc_status: "aktif" | "batal"
      document_type:
        | "po"
        | "penerimaan"
        | "order"
        | "surat_jalan"
        | "faktur"
        | "pembayaran"
        | "credit_note"
      invoice_status: "draft" | "terbit" | "lunas" | "batal"
      kondisi_kemasan: "baik" | "rusak"
      location_type: "normal" | "karantina"
      movement_type:
        | "terima"
        | "jual"
        | "retur_jual"
        | "retur_beli"
        | "pindah"
        | "penyesuaian"
        | "buang"
      order_status:
        | "draft"
        | "menunggu_persetujuan"
        | "disetujui"
        | "dipick"
        | "selesai"
        | "batal"
      payment_method: "tunai" | "transfer"
      po_status: "draft" | "dipesan" | "sebagian" | "selesai" | "batal"
      pricing_unit_t: "pack" | "karton" | "kg"
      receipt_status: "draft" | "terkonfirmasi" | "batal"
      return_fate: "kembali_stok" | "karantina" | "dibuang"
      return_reason: "rusak" | "mencair" | "salah_kirim" | "kedaluwarsa"
      tracking_type: "fixed" | "catch_weight"
      user_role: "owner" | "admin" | "gudang" | "sales" | "keuangan"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      batch_status: ["aktif", "karantina", "habis", "dibuang"],
      carton_status: ["tersedia", "terjual", "dibuang"],
      customer_type: [
        "reseller",
        "agen",
        "restoran",
        "kafe",
        "toko",
        "katering",
        "lainnya",
      ],
      doc_status: ["aktif", "batal"],
      document_type: [
        "po",
        "penerimaan",
        "order",
        "surat_jalan",
        "faktur",
        "pembayaran",
        "credit_note",
      ],
      invoice_status: ["draft", "terbit", "lunas", "batal"],
      kondisi_kemasan: ["baik", "rusak"],
      location_type: ["normal", "karantina"],
      movement_type: [
        "terima",
        "jual",
        "retur_jual",
        "retur_beli",
        "pindah",
        "penyesuaian",
        "buang",
      ],
      order_status: [
        "draft",
        "menunggu_persetujuan",
        "disetujui",
        "dipick",
        "selesai",
        "batal",
      ],
      payment_method: ["tunai", "transfer"],
      po_status: ["draft", "dipesan", "sebagian", "selesai", "batal"],
      pricing_unit_t: ["pack", "karton", "kg"],
      receipt_status: ["draft", "terkonfirmasi", "batal"],
      return_fate: ["kembali_stok", "karantina", "dibuang"],
      return_reason: ["rusak", "mencair", "salah_kirim", "kedaluwarsa"],
      tracking_type: ["fixed", "catch_weight"],
      user_role: ["owner", "admin", "gudang", "sales", "keuangan"],
    },
  },
} as const
