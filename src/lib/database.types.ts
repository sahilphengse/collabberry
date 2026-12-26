
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "booking_events": {
                  Row: {
                    "actor": string | null,"amount": number | null,"booking_id": string,"created_at": string,"id": number,"kind": string,"note": string | null,"stage": Database["public"]['Enums']["booking_stage"],"stripe_ref": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor"?: string | null,"amount"?: number | null,"booking_id": string,"created_at"?: string,"id"?: never,"kind"?: string,"note"?: string | null,"stage": Database["public"]['Enums']["booking_stage"],"stripe_ref"?: string | null
                  }
                  Update: {
                    "actor"?: string | null,"amount"?: number | null,"booking_id"?: string,"created_at"?: string,"id"?: never,"kind"?: string,"note"?: string | null,"stage"?: Database["public"]['Enums']["booking_stage"],"stripe_ref"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_events_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "booked_at": string,"brand_id": string,"brief": string | null,"campaign_id": string | null,"checkout_item_id": string | null,"creator_id": string,"currency": string,"deliverables": string | null,"discount_code": string | null,"draft_url": string | null,"due_on": string | null,"id": string,"live_at": string | null,"live_post_url": string | null,"package_id": string | null,"package_name": string,"platform_fee": number,"price": number,"product_id": string | null,"refund_attempt": number,"refund_started_at": string | null,"refunded_at": string | null,"release_approved_at": string | null,"release_attempt": number,"release_started_at": string | null,"released_at": string | null,"stage": Database["public"]['Enums']["booking_stage"],"stripe_charge_ref": string | null,"stripe_payment_ref": string | null,"stripe_refund_ref": string | null,"stripe_transfer_ref": string | null,"usage_rights": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "booked_at"?: string,"brand_id": string,"brief"?: string | null,"campaign_id"?: string | null,"checkout_item_id"?: string | null,"creator_id": string,"currency"?: string,"deliverables"?: string | null,"discount_code"?: string | null,"draft_url"?: string | null,"due_on"?: string | null,"id"?: string,"live_at"?: string | null,"live_post_url"?: string | null,"package_id"?: string | null,"package_name": string,"platform_fee"?: number,"price": number,"product_id"?: string | null,"refund_attempt"?: number,"refund_started_at"?: string | null,"refunded_at"?: string | null,"release_approved_at"?: string | null,"release_attempt"?: number,"release_started_at"?: string | null,"released_at"?: string | null,"stage"?: Database["public"]['Enums']["booking_stage"],"stripe_charge_ref"?: string | null,"stripe_payment_ref"?: string | null,"stripe_refund_ref"?: string | null,"stripe_transfer_ref"?: string | null,"usage_rights"?: string | null
                  }
                  Update: {
                    "booked_at"?: string,"brand_id"?: string,"brief"?: string | null,"campaign_id"?: string | null,"checkout_item_id"?: string | null,"creator_id"?: string,"currency"?: string,"deliverables"?: string | null,"discount_code"?: string | null,"draft_url"?: string | null,"due_on"?: string | null,"id"?: string,"live_at"?: string | null,"live_post_url"?: string | null,"package_id"?: string | null,"package_name"?: string,"platform_fee"?: number,"price"?: number,"product_id"?: string | null,"refund_attempt"?: number,"refund_started_at"?: string | null,"refunded_at"?: string | null,"release_approved_at"?: string | null,"release_attempt"?: number,"release_started_at"?: string | null,"released_at"?: string | null,"stage"?: Database["public"]['Enums']["booking_stage"],"stripe_charge_ref"?: string | null,"stripe_payment_ref"?: string | null,"stripe_refund_ref"?: string | null,"stripe_transfer_ref"?: string | null,"usage_rights"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_checkout_item_id_fkey"
      columns: ["checkout_item_id"]
isOneToOne: true
      referencedRelation: "checkout_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_package_id_fkey"
      columns: ["package_id"]
isOneToOne: false
      referencedRelation: "creator_packages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_members": {
                  Row: {
                    "brand_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "brand_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_members_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_shops": {
                  Row: {
                    "brand_id": string,"created_at": string,"shop_domain": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"shop_domain": string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"shop_domain"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_shops_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"brands": {
                  Row: {
                    "categories": (string)[],"category": string | null,"country": string,"created_at": string,"id": string,"name": string,"plan": string,"target_audience": NonNullable<Json>,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "categories"?: (string)[],"category"?: string | null,"country"?: string,"created_at"?: string,"id"?: string,"name": string,"plan"?: string,"target_audience"?: NonNullable<Json>,"website"?: string | null
                  }
                  Update: {
                    "categories"?: (string)[],"category"?: string | null,"country"?: string,"created_at"?: string,"id"?: string,"name"?: string,"plan"?: string,"target_audience"?: NonNullable<Json>,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"campaign_creators": {
                  Row: {
                    "campaign_id": string,"commission_pct": number,"creator_id": string,"deliverables": string | null,"fee": number,"offered_at": string,"responded_at": string | null,"status": Database["public"]['Enums']["offer_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"commission_pct"?: number,"creator_id": string,"deliverables"?: string | null,"fee"?: number,"offered_at"?: string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["offer_status"]
                  }
                  Update: {
                    "campaign_id"?: string,"commission_pct"?: number,"creator_id"?: string,"deliverables"?: string | null,"fee"?: number,"offered_at"?: string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["offer_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_creators_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_creators_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    }
                  ]
                },"campaigns": {
                  Row: {
                    "brand_id": string,"brief": NonNullable<Json>,"budget": number | null,"created_at": string,"currency": string,"ends_on": string | null,"id": string,"name": string,"starts_on": string | null,"status": Database["public"]['Enums']["campaign_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"brief"?: NonNullable<Json>,"budget"?: number | null,"created_at"?: string,"currency"?: string,"ends_on"?: string | null,"id"?: string,"name": string,"starts_on"?: string | null,"status"?: Database["public"]['Enums']["campaign_status"]
                  }
                  Update: {
                    "brand_id"?: string,"brief"?: NonNullable<Json>,"budget"?: number | null,"created_at"?: string,"currency"?: string,"ends_on"?: string | null,"id"?: string,"name"?: string,"starts_on"?: string | null,"status"?: Database["public"]['Enums']["campaign_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaigns_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"cart_items": {
                  Row: {
                    "brand_id": string,"brief": string | null,"created_at": string,"id": string,"package_id": string,"product_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"brief"?: string | null,"created_at"?: string,"id"?: string,"package_id": string,"product_id"?: string | null
                  }
                  Update: {
                    "brand_id"?: string,"brief"?: string | null,"created_at"?: string,"id"?: string,"package_id"?: string,"product_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cart_items_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_package_id_fkey"
      columns: ["package_id"]
isOneToOne: false
      referencedRelation: "creator_packages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"checkout_items": {
                  Row: {
                    "brief": string | null,"checkout_id": string,"creator_id": string,"deliverables": string | null,"delivery_days": number,"id": string,"package_id": string | null,"package_name": string,"platform_fee": number,"price": number,"product_id": string | null,"usage_rights": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "brief"?: string | null,"checkout_id": string,"creator_id": string,"deliverables"?: string | null,"delivery_days": number,"id"?: string,"package_id"?: string | null,"package_name": string,"platform_fee": number,"price": number,"product_id"?: string | null,"usage_rights"?: string | null
                  }
                  Update: {
                    "brief"?: string | null,"checkout_id"?: string,"creator_id"?: string,"deliverables"?: string | null,"delivery_days"?: number,"id"?: string,"package_id"?: string | null,"package_name"?: string,"platform_fee"?: number,"price"?: number,"product_id"?: string | null,"usage_rights"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkout_items_checkout_id_fkey"
      columns: ["checkout_id"]
isOneToOne: false
      referencedRelation: "checkouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_package_id_fkey"
      columns: ["package_id"]
isOneToOne: false
      referencedRelation: "creator_packages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"checkouts": {
                  Row: {
                    "amount_total": number,"brand_id": string,"created_at": string,"created_by": string | null,"currency": string,"id": string,"paid_at": string | null,"status": string,"stripe_payment_ref": string | null,"stripe_session_ref": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_total": number,"brand_id": string,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"paid_at"?: string | null,"status"?: string,"stripe_payment_ref"?: string | null,"stripe_session_ref"?: string | null
                  }
                  Update: {
                    "amount_total"?: number,"brand_id"?: string,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"paid_at"?: string | null,"status"?: string,"stripe_payment_ref"?: string | null,"stripe_session_ref"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkouts_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"clicks": {
                  Row: {
                    "city": string | null,"clicked_at": string,"country": string | null,"device": string | null,"id": number,"link_id": string,"platform": Database["public"]['Enums']["social_platform"] | null,"region": string | null,"routed_channel": Database["public"]['Enums']["sales_channel"] | null,"session_id": string | null,"visitor_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"clicked_at"?: string,"country"?: string | null,"device"?: string | null,"id"?: never,"link_id": string,"platform"?: Database["public"]['Enums']["social_platform"] | null,"region"?: string | null,"routed_channel"?: Database["public"]['Enums']["sales_channel"] | null,"session_id"?: string | null,"visitor_hash"?: string | null
                  }
                  Update: {
                    "city"?: string | null,"clicked_at"?: string,"country"?: string | null,"device"?: string | null,"id"?: never,"link_id"?: string,"platform"?: Database["public"]['Enums']["social_platform"] | null,"region"?: string | null,"routed_channel"?: Database["public"]['Enums']["sales_channel"] | null,"session_id"?: string | null,"visitor_hash"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "clicks_link_id_fkey"
      columns: ["link_id"]
isOneToOne: false
      referencedRelation: "links"
      referencedColumns: ["id"]
    }
                  ]
                },"creator_accounts": {
                  Row: {
                    "connected_at": string,"creator_id": string,"external_id": string | null,"handle": string | null,"id": string,"last_synced_at": string | null,"platform": Database["public"]['Enums']["social_platform"],"token_ref": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "connected_at"?: string,"creator_id": string,"external_id"?: string | null,"handle"?: string | null,"id"?: string,"last_synced_at"?: string | null,"platform": Database["public"]['Enums']["social_platform"],"token_ref"?: string | null
                  }
                  Update: {
                    "connected_at"?: string,"creator_id"?: string,"external_id"?: string | null,"handle"?: string | null,"id"?: string,"last_synced_at"?: string | null,"platform"?: Database["public"]['Enums']["social_platform"],"token_ref"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "creator_accounts_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    }
                  ]
                },"creator_packages": {
                  Row: {
                    "active": boolean,"created_at": string,"creator_id": string,"currency": string,"deliverables": string | null,"delivery_days": number,"id": string,"name": string,"platform": Database["public"]['Enums']["social_platform"] | null,"price": number,"sort_order": number,"usage_rights": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"creator_id": string,"currency"?: string,"deliverables"?: string | null,"delivery_days"?: number,"id"?: string,"name": string,"platform"?: Database["public"]['Enums']["social_platform"] | null,"price": number,"sort_order"?: number,"usage_rights"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"creator_id"?: string,"currency"?: string,"deliverables"?: string | null,"delivery_days"?: number,"id"?: string,"name"?: string,"platform"?: Database["public"]['Enums']["social_platform"] | null,"price"?: number,"sort_order"?: number,"usage_rights"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "creator_packages_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    }
                  ]
                },"creators": {
                  Row: {
                    "approval_status": string,"audience": NonNullable<Json>,"avatar_path": string | null,"avg_delivery_days": number | null,"avg_views": number | null,"bio": string | null,"categories": (string)[],"city": string | null,"country": string,"created_at": string,"currency": string,"display_name": string,"engagement_rate": number | null,"fake_follower_pct": number | null,"followers": number,"handle": string,"id": string,"invited_by": string | null,"is_sample": boolean,"niche": string | null,"number": number,"payouts_enabled": boolean,"price_per_post": number | null,"primary_language": string | null,"rating": number | null,"review_count": number,"stripe_account_ref": string | null,"tax_form_status": string,"tax_form_submitted_at": string | null,"updated_at": string,"user_id": string | null,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "approval_status"?: string,"audience"?: NonNullable<Json>,"avatar_path"?: string | null,"avg_delivery_days"?: number | null,"avg_views"?: number | null,"bio"?: string | null,"categories"?: (string)[],"city"?: string | null,"country"?: string,"created_at"?: string,"currency"?: string,"display_name": string,"engagement_rate"?: number | null,"fake_follower_pct"?: number | null,"followers"?: number,"handle": string,"id"?: string,"invited_by"?: string | null,"is_sample"?: boolean,"niche"?: string | null,"number"?: number,"payouts_enabled"?: boolean,"price_per_post"?: number | null,"primary_language"?: string | null,"rating"?: number | null,"review_count"?: number,"stripe_account_ref"?: string | null,"tax_form_status"?: string,"tax_form_submitted_at"?: string | null,"updated_at"?: string,"user_id"?: string | null,"verified"?: boolean
                  }
                  Update: {
                    "approval_status"?: string,"audience"?: NonNullable<Json>,"avatar_path"?: string | null,"avg_delivery_days"?: number | null,"avg_views"?: number | null,"bio"?: string | null,"categories"?: (string)[],"city"?: string | null,"country"?: string,"created_at"?: string,"currency"?: string,"display_name"?: string,"engagement_rate"?: number | null,"fake_follower_pct"?: number | null,"followers"?: number,"handle"?: string,"id"?: string,"invited_by"?: string | null,"is_sample"?: boolean,"niche"?: string | null,"number"?: number,"payouts_enabled"?: boolean,"price_per_post"?: number | null,"primary_language"?: string | null,"rating"?: number | null,"review_count"?: number,"stripe_account_ref"?: string | null,"tax_form_status"?: string,"tax_form_submitted_at"?: string | null,"updated_at"?: string,"user_id"?: string | null,"verified"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "creators_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    }
                  ]
                },"deliverables": {
                  Row: {
                    "body": string | null,"booking_id": string,"external_url": string | null,"feedback": string | null,"id": string,"kind": string,"reviewed_at": string | null,"status": string,"storage_path": string | null,"submitted_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"booking_id": string,"external_url"?: string | null,"feedback"?: string | null,"id"?: string,"kind": string,"reviewed_at"?: string | null,"status"?: string,"storage_path"?: string | null,"submitted_at"?: string,"version": number
                  }
                  Update: {
                    "body"?: string | null,"booking_id"?: string,"external_url"?: string | null,"feedback"?: string | null,"id"?: string,"kind"?: string,"reviewed_at"?: string | null,"status"?: string,"storage_path"?: string | null,"submitted_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "deliverables_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"disputes": {
                  Row: {
                    "booking_id": string,"created_at": string,"id": string,"opened_by": string | null,"reason": string,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"source": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"created_at"?: string,"id"?: string,"opened_by"?: string | null,"reason": string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"source"?: string,"status"?: string
                  }
                  Update: {
                    "booking_id"?: string,"created_at"?: string,"id"?: string,"opened_by"?: string | null,"reason"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"source"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "disputes_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"lift_tests": {
                  Row: {
                    "baseline_start": string | null,"campaign_id": string,"channels": (Database["public"]['Enums']["sales_channel"])[] | null,"control_growth_pct": number | null,"control_regions": (string)[],"created_at": string,"id": string,"incremental_sales": number | null,"status": string,"test_end": string | null,"test_growth_pct": number | null,"test_regions": (string)[],"test_start": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "baseline_start"?: string | null,"campaign_id": string,"channels"?: (Database["public"]['Enums']["sales_channel"])[] | null,"control_growth_pct"?: number | null,"control_regions": (string)[],"created_at"?: string,"id"?: string,"incremental_sales"?: number | null,"status"?: string,"test_end"?: string | null,"test_growth_pct"?: number | null,"test_regions": (string)[],"test_start"?: string | null
                  }
                  Update: {
                    "baseline_start"?: string | null,"campaign_id"?: string,"channels"?: (Database["public"]['Enums']["sales_channel"])[] | null,"control_growth_pct"?: number | null,"control_regions"?: (string)[],"created_at"?: string,"id"?: string,"incremental_sales"?: number | null,"status"?: string,"test_end"?: string | null,"test_growth_pct"?: number | null,"test_regions"?: (string)[],"test_start"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lift_tests_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    }
                  ]
                },"links": {
                  Row: {
                    "active": boolean,"booking_id": string | null,"campaign_id": string | null,"code": string,"created_at": string,"creator_id": string,"id": string,"platform": Database["public"]['Enums']["social_platform"] | null,"post_url": string | null,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"booking_id"?: string | null,"campaign_id"?: string | null,"code"?: string,"created_at"?: string,"creator_id": string,"id"?: string,"platform"?: Database["public"]['Enums']["social_platform"] | null,"post_url"?: string | null,"product_id": string
                  }
                  Update: {
                    "active"?: boolean,"booking_id"?: string | null,"campaign_id"?: string | null,"code"?: string,"created_at"?: string,"creator_id"?: string,"id"?: string,"platform"?: Database["public"]['Enums']["social_platform"] | null,"post_url"?: string | null,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "links_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "links_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "links_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "links_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "amount": number,"attribution": Database["public"]['Enums']["attribution_type"],"booking_id": string | null,"brand_id": string,"campaign_id": string | null,"channel": Database["public"]['Enums']["sales_channel"],"click_id": number | null,"creator_id": string | null,"currency": string,"external_order_id": string,"id": string,"link_id": string | null,"ordered_at": string,"product_id": string | null,"quantity": number,"source_updated_at": string | null,"status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"attribution"?: Database["public"]['Enums']["attribution_type"],"booking_id"?: string | null,"brand_id": string,"campaign_id"?: string | null,"channel": Database["public"]['Enums']["sales_channel"],"click_id"?: number | null,"creator_id"?: string | null,"currency"?: string,"external_order_id": string,"id"?: string,"link_id"?: string | null,"ordered_at"?: string,"product_id"?: string | null,"quantity"?: number,"source_updated_at"?: string | null,"status"?: Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "amount"?: number,"attribution"?: Database["public"]['Enums']["attribution_type"],"booking_id"?: string | null,"brand_id"?: string,"campaign_id"?: string | null,"channel"?: Database["public"]['Enums']["sales_channel"],"click_id"?: number | null,"creator_id"?: string | null,"currency"?: string,"external_order_id"?: string,"id"?: string,"link_id"?: string | null,"ordered_at"?: string,"product_id"?: string | null,"quantity"?: number,"source_updated_at"?: string | null,"status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_click_id_fkey"
      columns: ["click_id"]
isOneToOne: false
      referencedRelation: "clicks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_link_id_fkey"
      columns: ["link_id"]
isOneToOne: false
      referencedRelation: "links"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"payout_items": {
                  Row: {
                    "amount": number,"booking_id": string | null,"campaign_id": string | null,"id": string,"kind": string,"order_id": string | null,"payout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"booking_id"?: string | null,"campaign_id"?: string | null,"id"?: string,"kind": string,"order_id"?: string | null,"payout_id": string
                  }
                  Update: {
                    "amount"?: number,"booking_id"?: string | null,"campaign_id"?: string | null,"id"?: string,"kind"?: string,"order_id"?: string | null,"payout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payout_items_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payout_items_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payout_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payout_items_payout_id_fkey"
      columns: ["payout_id"]
isOneToOne: false
      referencedRelation: "payouts"
      referencedColumns: ["id"]
    }
                  ]
                },"payouts": {
                  Row: {
                    "adjustments": number,"backup_withholding": number,"created_at": string,"creator_id": string,"currency": string,"gross_amount": number,"id": string,"net_amount": number | null,"paid_at": string | null,"period_end": string,"period_start": string,"provider_reference": string | null,"status": Database["public"]['Enums']["payout_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "adjustments"?: number,"backup_withholding"?: number,"created_at"?: string,"creator_id": string,"currency"?: string,"gross_amount"?: number,"id"?: string,"net_amount"?: never,"paid_at"?: string | null,"period_end": string,"period_start": string,"provider_reference"?: string | null,"status"?: Database["public"]['Enums']["payout_status"]
                  }
                  Update: {
                    "adjustments"?: number,"backup_withholding"?: number,"created_at"?: string,"creator_id"?: string,"currency"?: string,"gross_amount"?: number,"id"?: string,"net_amount"?: never,"paid_at"?: string | null,"period_end"?: string,"period_start"?: string,"provider_reference"?: string | null,"status"?: Database["public"]['Enums']["payout_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "payouts_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    }
                  ]
                },"product_destinations": {
                  Row: {
                    "active": boolean,"channel": Database["public"]['Enums']["sales_channel"],"id": string,"priority": number,"product_id": string,"regions": (string)[] | null,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"channel": Database["public"]['Enums']["sales_channel"],"id"?: string,"priority"?: number,"product_id": string,"regions"?: (string)[] | null,"url": string
                  }
                  Update: {
                    "active"?: boolean,"channel"?: Database["public"]['Enums']["sales_channel"],"id"?: string,"priority"?: number,"product_id"?: string,"regions"?: (string)[] | null,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_destinations_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"brand_id": string,"category": string | null,"created_at": string,"currency": string,"id": string,"image_url": string | null,"name": string,"price": number | null,"sku": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"brand_id": string,"category"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"image_url"?: string | null,"name": string,"price"?: number | null,"sku"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"brand_id"?: string,"category"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"image_url"?: string | null,"name"?: string,"price"?: number | null,"sku"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string | null,"id": string,"phone": string | null,"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name"?: string | null,"id": string,"phone"?: string | null,"role": Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string | null,"id"?: string,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "body": string | null,"booking_id": string,"brand_id": string,"created_at": string,"creator_id": string,"rating": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"booking_id": string,"brand_id": string,"created_at"?: string,"creator_id": string,"rating": number
                  }
                  Update: {
                    "body"?: string | null,"booking_id"?: string,"brand_id"?: string,"created_at"?: string,"creator_id"?: string,"rating"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    }
                  ]
                },"waitlist": {
                  Row: {
                    "created_at": string,"creator_number": number | null,"email": string,"id": string,"role": string,"source": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_number"?: number | null,"email": string,"id"?: string,"role": string,"source"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"creator_number"?: number | null,"email"?: string,"id"?: string,"role"?: string,"source"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "creator_category_roas": {
                  Row: {
                    "category": string | null,"creator_id": string,"live_bookings": number,"orders": number | null,"roas": number | null,"sales": number | null,"spend": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "bookings_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "approve_release":
{ Args: { "p_actor": string,"p_booking": string }; Returns: undefined
                           },
"claim_refund":
{ Args: { "p_actor": string,"p_as_admin": boolean,"p_booking": string,"p_reason": string }; Returns: {
              "booked_at": string,
"brand_id": string,
"brief": string | null,
"campaign_id": string | null,
"checkout_item_id": string | null,
"creator_id": string,
"currency": string,
"deliverables": string | null,
"discount_code": string | null,
"draft_url": string | null,
"due_on": string | null,
"id": string,
"live_at": string | null,
"live_post_url": string | null,
"package_id": string | null,
"package_name": string,
"platform_fee": number,
"price": number,
"product_id": string | null,
"refund_attempt": number,
"refund_started_at": string | null,
"refunded_at": string | null,
"release_approved_at": string | null,
"release_attempt": number,
"release_started_at": string | null,
"released_at": string | null,
"stage": Database["public"]['Enums']["booking_stage"],
"stripe_charge_ref": string | null,
"stripe_payment_ref": string | null,
"stripe_refund_ref": string | null,
"stripe_transfer_ref": string | null,
"usage_rights": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_release":
{ Args: { "p_booking": string }; Returns: {
              "booked_at": string,
"brand_id": string,
"brief": string | null,
"campaign_id": string | null,
"checkout_item_id": string | null,
"creator_id": string,
"currency": string,
"deliverables": string | null,
"discount_code": string | null,
"draft_url": string | null,
"due_on": string | null,
"id": string,
"live_at": string | null,
"live_post_url": string | null,
"package_id": string | null,
"package_name": string,
"platform_fee": number,
"price": number,
"product_id": string | null,
"refund_attempt": number,
"refund_started_at": string | null,
"refunded_at": string | null,
"release_approved_at": string | null,
"release_attempt": number,
"release_started_at": string | null,
"released_at": string | null,
"stage": Database["public"]['Enums']["booking_stage"],
"stripe_charge_ref": string | null,
"stripe_payment_ref": string | null,
"stripe_refund_ref": string | null,
"stripe_transfer_ref": string | null,
"usage_rights": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: false
        isSetofReturn: true
      } },
"close_chargeback":
{ Args: { "p_lost": boolean,"p_payment": string,"p_ref": string }; Returns: undefined
                           },
"confirm_refund":
{ Args: { "p_amount_cents": number,"p_booking": string,"p_refund": string }; Returns: boolean
                           },
"confirm_release":
{ Args: { "p_amount_cents": number,"p_booking": string,"p_transfer": string }; Returns: boolean
                           },
"continue_dispute":
{ Args: { "p_actor": string,"p_dispute": string,"p_note": string }; Returns: string
                           },
"due_releases":
{ Args: { "p_limit"?: number }; Returns: string[]
                           },
"fail_refund":
{ Args: { "p_booking": string,"p_note": string }; Returns: undefined
                           },
"fail_release":
{ Args: { "p_booking": string,"p_note": string }; Returns: undefined
                           },
"fulfil_checkout":
{ Args: { "p_amount_cents": number,"p_charge": string,"p_checkout": string,"p_currency": string,"p_payment": string }; Returns: string[]
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"ingest_order":
{ Args: { "p_amount": number,"p_booking": string,"p_brand": string,"p_channel": Database["public"]['Enums']["sales_channel"],"p_code": string,"p_currency": string,"p_discount": string,"p_external_id": string,"p_ordered_at": string,"p_quantity": number,"p_status": Database["public"]['Enums']["order_status"],"p_updated_at": string }; Returns: string
                           },
"mark_live":
{ Args: { "p_actor": string,"p_booking": string,"p_url": string }; Returns: undefined
                           },
"open_chargeback":
{ Args: { "p_payment": string,"p_ref": string }; Returns: number
                           },
"open_dispute":
{ Args: { "p_actor": string,"p_booking": string,"p_reason": string }; Returns: undefined
                           },
"reclaim_refunds":
{ Args: { "p_limit"?: number }; Returns: {
              "booked_at": string,
"brand_id": string,
"brief": string | null,
"campaign_id": string | null,
"checkout_item_id": string | null,
"creator_id": string,
"currency": string,
"deliverables": string | null,
"discount_code": string | null,
"draft_url": string | null,
"due_on": string | null,
"id": string,
"live_at": string | null,
"live_post_url": string | null,
"package_id": string | null,
"package_name": string,
"platform_fee": number,
"price": number,
"product_id": string | null,
"refund_attempt": number,
"refund_started_at": string | null,
"refunded_at": string | null,
"release_approved_at": string | null,
"release_attempt": number,
"release_started_at": string | null,
"released_at": string | null,
"stage": Database["public"]['Enums']["booking_stage"],
"stripe_charge_ref": string | null,
"stripe_payment_ref": string | null,
"stripe_refund_ref": string | null,
"stripe_transfer_ref": string | null,
"usage_rights": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "bookings"
        isOneToOne: false
        isSetofReturn: true
      } },
"record_stripe_event":
{ Args: { "p_id": string,"p_type": string }; Returns: undefined
                           },
"review_deliverable":
{ Args: { "p_actor": string,"p_approve": boolean,"p_booking": string,"p_feedback": string,"p_kind": string }; Returns: undefined
                           },
"search_creators":
{ Args: { "p_category"?: string,"p_include_samples"?: boolean,"p_limit"?: number,"p_max_price"?: number,"p_offset"?: number,"p_platform"?: Database["public"]['Enums']["social_platform"],"p_query"?: string,"p_sort"?: string }; Returns: {
              "avatar_path": string,"avg_delivery_days": number,"bio": string,"categories": (string)[],"city": string,"country": string,"display_name": string,"followers": number,"from_price": number,"handle": string,"id": string,"live_bookings": number,"niche": string,"platforms": (Database["public"]['Enums']["social_platform"])[],"rating": number,"review_count": number,"roas": number,"total": number,"verified": boolean
            }[]
                           },
"stripe_event_seen":
{ Args: { "p_id": string }; Returns: boolean
                           },
"submit_deliverable":
{ Args: { "p_actor": string,"p_body": string,"p_booking": string,"p_kind": string,"p_path": string,"p_url": string }; Returns: undefined
                           }
          }
          Enums: {
            "attribution_type": "link"|"code"|"partnership_ad"|"dm_checkout"|"lift_test","booking_stage": "booked"|"script"|"draft"|"approved"|"live"|"results"|"cancelled"|"refunded","campaign_status": "draft"|"active"|"paused"|"completed","offer_status": "offered"|"accepted"|"declined"|"live"|"completed"|"cancelled","order_status": "pending"|"confirmed"|"delivered"|"returned"|"cancelled","payout_status": "pending"|"processing"|"paid"|"failed","sales_channel": "amazon"|"shopify"|"tiktok_shop"|"walmart"|"target"|"brand_site"|"instagram_dm_checkout"|"retail_store"|"other","social_platform": "instagram"|"youtube"|"whatsapp"|"moj"|"sharechat"|"josh"|"tiktok"|"x"|"snapchat"|"threads"|"linkedin"|"podcast"|"other","user_role": "creator"|"brand"|"admin"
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
            "attribution_type": ["link", "code", "partnership_ad", "dm_checkout", "lift_test"],"booking_stage": ["booked", "script", "draft", "approved", "live", "results", "cancelled", "refunded"],"campaign_status": ["draft", "active", "paused", "completed"],"offer_status": ["offered", "accepted", "declined", "live", "completed", "cancelled"],"order_status": ["pending", "confirmed", "delivered", "returned", "cancelled"],"payout_status": ["pending", "processing", "paid", "failed"],"sales_channel": ["amazon", "shopify", "tiktok_shop", "walmart", "target", "brand_site", "instagram_dm_checkout", "retail_store", "other"],"social_platform": ["instagram", "youtube", "whatsapp", "moj", "sharechat", "josh", "tiktok", "x", "snapchat", "threads", "linkedin", "podcast", "other"],"user_role": ["creator", "brand", "admin"]
          }
        }
} as const
