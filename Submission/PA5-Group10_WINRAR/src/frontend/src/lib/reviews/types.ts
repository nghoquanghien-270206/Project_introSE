export type ReviewLifecycleState =
  | "not_assigned"
  | "eligible"
  | "submitted_editable"
  | "locked_7d"
  | "revoked"
  | "expired_30d"
  | "locked_disputed";

export interface PublicTutorReviewItem {
  id: string;
  reviewer_masked_name: string;
  stars: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  is_edited: boolean;
}

export interface SavedTutorReviewRecord {
  id: string;
  engagement_id: string;
  tutor_profile_id: string;
  stars: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  edit_deadline_at: string;
  is_edited: boolean;
  is_revoked: boolean;
  revoked_at: string | null;
}

export interface EngagementReviewContextResponse {
  engagement_id: string;
  class_code: string;
  class_title: string;
  subject: string;
  grade: string;
  engagement_status: string;
  tutor_name: string;
  tutor_profile_id: string | null;
  assigned_at: string | null;
  review_deadline_at: string | null;
  masked_preview_name: string;
  review_state: ReviewLifecycleState;
  review: SavedTutorReviewRecord | null;
}

export interface TutorReviewMutationResponse {
  review: SavedTutorReviewRecord;
  rating_avg: number | null;
  rating_count: number;
  is_featured_tutor: boolean;
}
