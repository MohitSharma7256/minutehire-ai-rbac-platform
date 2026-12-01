import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../../lib/api';
import type { Conversation, InputSource, Message } from '../../types';

export function useConversations() {
  return useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await api<Conversation[]>('/conversations?limit=40')).data,
  });
}

export function useConversation(id: string | null) {
  return useQuery({
    queryKey: ['conversation', id],
    enabled: Boolean(id),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    queryFn: async () => {
      const response = await api<{ conversation: Conversation; messages: Message[] }>(`/conversations/${id}`);
      return response.data;
    },
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title?: string) =>
      (await api<Conversation>('/conversations', { method: 'POST', body: title ? { title } : {} })).data,
    onSuccess: (created) => {
      queryClient.setQueryData(['conversation', created.id], { conversation: created, messages: [] as Message[] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

export interface SendMessagePayload {
  conversationId: string;
  content: string;
  source: InputSource;
  clientMessageId: string;
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SendMessagePayload) => {
      const response = await api<{ userMessage: Message; assistantMessage: Message }>(
        `/conversations/${payload.conversationId}/messages`,
        {
          method: 'POST',
          body: { content: payload.content, source: payload.source, clientMessageId: payload.clientMessageId },
        },
      );
      return response.data;
    },
    onSuccess: (data, payload) => {
      queryClient.setQueryData<{ conversation: Conversation; messages: Message[] }>(
        ['conversation', payload.conversationId],
        (existing) => {
          if (!existing) return existing;
          const seen = new Set(existing.messages.map((message) => message.id));
          const nextMessages = [...existing.messages];
          if (!seen.has(data.userMessage.id)) nextMessages.push(data.userMessage);
          if (!seen.has(data.assistantMessage.id)) nextMessages.push(data.assistantMessage);
          return {
            conversation: {
              ...existing.conversation,
              messageCount: nextMessages.length,
              updatedAt: data.assistantMessage.createdAt,
            },
            messages: nextMessages,
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

export function useRenameConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; title: string }) =>
      (await api<Conversation>(`/conversations/${input.id}`, { method: 'PATCH', body: { title: input.title } })).data,
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation', input.id] });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api<{ ok: boolean }>(`/conversations/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: ['conversation', id] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}
