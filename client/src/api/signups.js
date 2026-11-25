import apiClient from './client';

export function decideSignup(id, decision) {
  return apiClient.patch(`/signups/${id}/decision`, { decision }).then((res) => res.data.signup);
}

export function withdrawSignup(id) {
  return apiClient.delete(`/signups/${id}`).then((res) => res.data.signup);
}

export function listMySignups(params) {
  return apiClient.get('/me/signups', { params }).then((res) => res.data);
}

export function getMyWeeklySummary() {
  return apiClient.get('/me/weekly-summary').then((res) => res.data);
}
