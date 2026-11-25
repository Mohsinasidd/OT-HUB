import apiClient from './client';

export function getMonthlyReport(month) {
  return apiClient.get('/reports/monthly', { params: { month } }).then((res) => res.data);
}
