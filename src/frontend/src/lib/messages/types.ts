export type ChatState =
  | "active"
  | "locked_before_fee"
  | "locked_disputed"
  | "cancelled_deleted";

export interface MessageThreadSummary {
  engagement_id: string;
  conversation_id: string | null;
  class_code: string;
  class_title: string;
  subject: string;
  engagement_status: string;
  chat_state: ChatState;
  status_label: string;
  counterpart_name: string;
  counterpart_role_label: string;
  counterpart_public_tutor_profile_id?: string | null;
  unread_count?: number;
  is_pinned?: boolean;
  is_muted?: boolean;
  last_message_preview: string | null;
  last_message_at: string | null;
  updated_at: string;
}

export interface MessageThreadListResponse {
  role: "learner" | "tutor";
  items: MessageThreadSummary[];
  total_unread_count?: number;
}

export type MessagePreferenceAction =
  | "mark_read" | "mark_unread"
  | "pin" | "unpin" | "mute" | "unmute" | "hide";

export interface MessagePreferenceResponse {
  thread: MessageThreadSummary | null;
  total_unread_count: number;
}

export interface ClassMessageItem {
  id: string;
  conversation_id: string;
  sender_id: string;
  is_mine: boolean;
  sender_name: string;
  body: string;
  client_message_id: string;
  created_at: string;
}

export interface MessageThreadDetailResponse {
  thread: MessageThreadSummary;
  messages: ClassMessageItem[];
}

export interface SendClassMessageResponse {
  message: ClassMessageItem;
  idempotent_replay: boolean;
}
