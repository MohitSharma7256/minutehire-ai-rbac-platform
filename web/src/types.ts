export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';
export type LogStatus = 'SUCCESS' | 'FAILED';
export type InputSource = 'VOICE' | 'TEXT';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  subject?: string | null;
  gradeLevel?: string | null;
}

export interface Conversation {
  id: string;
  title: string;
  roleContext: Role;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  preview?: string | null;
}

export interface Message {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  source: InputSource;
  model?: string | null;
  provider?: string | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  latencyMs?: number | null;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId: string | null;
  user: { name: string | null; email: string };
  userRole: Role | null;
  conversationId: string | null;
  messageId: string | null;
  promptText: string | null;
  responseText: string | null;
  status: LogStatus;
  errorCode: string | null;
  errorMessage: string | null;
  source: InputSource | null;
  provider: string | null;
  model: string | null;
  latencyMs: number | null;
  tokensIn: number | null;
  tokensOut: number | null;
  requestId: string | null;
  createdAt: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Analytics {
  window: { days: number; since: string };
  users: { total: number; admins: number; teachers: number; students: number };
  conversations: { total: number };
  messages: { total: number };
  interactions: {
    total: number;
    success: number;
    failed: number;
    successRate: number;
    avgLatencyMs: number | null;
    students: number;
    teachers: number;
  };
  allTime: { total: number; success: number; failed: number; successRate: number };
  series: { day: string; total: number; failed: number }[];
  recent: ActivityLog[];
}
