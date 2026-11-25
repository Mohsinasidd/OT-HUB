import apiClient from './client';

export function listUsers(params) {
  return apiClient.get('/users', { params }).then((res) => res.data);
}

export function createUser(data) {
  return apiClient.post('/users', data).then((res) => res.data.user);
}

export function updateOtCap(id, weeklyOtCapHours) {
  return apiClient.patch(`/users/${id}/ot-cap`, { weeklyOtCapHours }).then((res) => res.data.user);
}
