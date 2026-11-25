import apiClient from './client';

export function listAuditLogs(params) {
  return apiClient.get('/audit-logs', { params }).then((res) => res.data);
}
